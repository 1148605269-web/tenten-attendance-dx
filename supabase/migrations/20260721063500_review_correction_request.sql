create or replace function public.review_correction_request_and_apply_snapshot(
  p_request_id uuid,
  p_decision text,
  p_owner_effective_at timestamptz default null,
  p_review_note text default null,
  p_supersedes_adjustment_id uuid default null,
  p_calculation_status text default null,
  p_anomaly_codes text[] default null,
  p_actual_break_minutes integer default null,
  p_actual_work_minutes integer default null,
  p_segments jsonb default null
)
returns public.correction_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_request public.correction_requests%rowtype;
  target_shift_id uuid;
  saved_day public.attendance_days%rowtype;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required';
  end if;

  if p_decision not in ('approved', 'rejected') then
    raise exception 'Invalid correction decision';
  end if;
  if p_decision = 'rejected' and nullif(btrim(p_review_note), '') is null then
    raise exception 'Rejected corrections require a review note';
  end if;

  select * into target_request
  from public.correction_requests
  where id = p_request_id
    and user_id = (select auth.uid())
    and status = 'pending'
  for update;

  if not found then
    raise exception 'Pending correction request not found';
  end if;

  if p_decision = 'approved' then
    if p_owner_effective_at is null then
      raise exception 'Approved corrections require an effective time';
    end if;
    if (p_owner_effective_at at time zone 'Asia/Tokyo')::date <> target_request.work_date then
      raise exception 'Correction time must be on the requested work date';
    end if;
    if p_calculation_status not in ('not_started', 'in_progress', 'ready', 'needs_review') then
      raise exception 'Invalid attendance calculation status';
    end if;
    if coalesce(p_actual_break_minutes, 0) < 0 or coalesce(p_actual_work_minutes, 0) < 0 then
      raise exception 'Attendance minutes cannot be negative';
    end if;
    if p_segments is null or jsonb_typeof(p_segments) <> 'array' then
      raise exception 'Attendance segments must be a JSON array';
    end if;
    if jsonb_array_length(p_segments) > 100 then
      raise exception 'Attendance segment limit exceeded';
    end if;

    if target_request.target_punch_event_id is not null and not exists (
      select 1
      from public.punch_events pe
      where pe.id = target_request.target_punch_event_id
        and pe.user_id = target_request.user_id
        and pe.employee_id = target_request.employee_id
        and pe.work_date = target_request.work_date
        and pe.event_type = target_request.requested_event_type
    ) then
      raise exception 'Correction target punch does not match the request';
    end if;

    if p_supersedes_adjustment_id is not null and not exists (
      select 1
      from public.punch_event_adjustments pa
      where pa.id = p_supersedes_adjustment_id
        and pa.user_id = target_request.user_id
        and pa.employee_id = target_request.employee_id
        and pa.work_date = target_request.work_date
        and pa.original_punch_event_id is not distinct from target_request.target_punch_event_id
        and not exists (
          select 1 from public.punch_event_adjustments newer
          where newer.supersedes_adjustment_id = pa.id
            and newer.user_id = pa.user_id
        )
    ) then
      raise exception 'Superseded adjustment is not active';
    end if;

    insert into public.punch_event_adjustments (
      user_id,
      employee_id,
      work_date,
      original_punch_event_id,
      correction_request_id,
      supersedes_adjustment_id,
      event_type,
      effective_at,
      source,
      reason,
      created_by_auth_user_id
    ) values (
      target_request.user_id,
      target_request.employee_id,
      target_request.work_date,
      target_request.target_punch_event_id,
      target_request.id,
      p_supersedes_adjustment_id,
      target_request.requested_event_type,
      p_owner_effective_at,
      'correction_approved',
      coalesce(nullif(btrim(p_review_note), ''), target_request.reason),
      (select auth.uid())
    );

    select ss.id into target_shift_id
    from public.schedule_shifts ss
    join public.schedule_weeks sw
      on sw.id = ss.schedule_week_id
     and sw.user_id = ss.user_id
    where ss.user_id = target_request.user_id
      and ss.employee_id = target_request.employee_id
      and ss.work_date = target_request.work_date
      and sw.status = 'published'
    order by sw.revision desc
    limit 1;

    insert into public.attendance_days (
      user_id,
      employee_id,
      work_date,
      day_status,
      break_minutes,
      actual_work_minutes,
      payable_work_minutes,
      attendance_source,
      calculation_status,
      review_status,
      schedule_shift_id,
      anomaly_codes,
      actual_break_minutes,
      staff_calculated_at
    ) values (
      target_request.user_id,
      target_request.employee_id,
      target_request.work_date,
      'worked',
      coalesce(p_actual_break_minutes, 0),
      coalesce(p_actual_work_minutes, 0),
      coalesce(p_actual_work_minutes, 0),
      'mixed',
      p_calculation_status,
      'unreviewed',
      target_shift_id,
      coalesce(p_anomaly_codes, '{}'::text[]),
      coalesce(p_actual_break_minutes, 0),
      now()
    )
    on conflict (user_id, employee_id, work_date) do update
    set
      day_status = 'worked',
      break_minutes = excluded.break_minutes,
      actual_work_minutes = excluded.actual_work_minutes,
      payable_work_minutes = case
        when public.attendance_days.manual_adjusted
          then public.attendance_days.payable_work_minutes
        else excluded.payable_work_minutes
      end,
      attendance_source = 'mixed',
      calculation_status = excluded.calculation_status,
      review_status = 'unreviewed',
      schedule_shift_id = excluded.schedule_shift_id,
      anomaly_codes = excluded.anomaly_codes,
      actual_break_minutes = excluded.actual_break_minutes,
      staff_calculated_at = excluded.staff_calculated_at,
      updated_at = now()
    returning * into saved_day;

    delete from public.attendance_segments
    where user_id = saved_day.user_id
      and attendance_day_id = saved_day.id;

    insert into public.attendance_segments (
      user_id,
      attendance_day_id,
      position,
      clock_in,
      clock_out
    )
    select
      saved_day.user_id,
      saved_day.id,
      row_number() over () - 1,
      (segment.clock_in at time zone 'Asia/Tokyo')::time,
      (segment.clock_out at time zone 'Asia/Tokyo')::time
    from jsonb_to_recordset(p_segments) as segment(
      clock_in timestamptz,
      clock_out timestamptz
    );
  end if;

  update public.correction_requests
  set
    status = p_decision,
    owner_effective_at = case
      when p_decision = 'approved' then p_owner_effective_at
      else null
    end,
    review_note = nullif(btrim(p_review_note), ''),
    reviewed_by_auth_user_id = (select auth.uid()),
    reviewed_at = now(),
    updated_at = now()
  where id = target_request.id
  returning * into target_request;

  return target_request;
end;
$$;

revoke all on function public.review_correction_request(
  uuid, text, timestamptz, text
) from public, anon, authenticated;

revoke all on function public.review_correction_request_and_apply_snapshot(
  uuid, text, timestamptz, text, uuid, text, text[], integer, integer, jsonb
) from public, anon;
grant execute on function public.review_correction_request_and_apply_snapshot(
  uuid, text, timestamptz, text, uuid, text, text[], integer, integer, jsonb
) to authenticated;
