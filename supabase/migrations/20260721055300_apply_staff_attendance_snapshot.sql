create or replace function public.apply_staff_attendance_snapshot(
  p_staff_auth_user_id uuid,
  p_work_date date,
  p_latest_punch_event_id uuid,
  p_calculation_status text,
  p_anomaly_codes text[],
  p_actual_break_minutes integer,
  p_actual_work_minutes integer,
  p_segments jsonb
)
returns public.attendance_days
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_account public.staff_accounts%rowtype;
  latest_event_id uuid;
  target_shift_id uuid;
  saved_day public.attendance_days%rowtype;
begin
  if p_calculation_status not in ('not_started', 'in_progress', 'ready', 'needs_review') then
    raise exception 'Invalid attendance calculation status';
  end if;

  if p_actual_break_minutes < 0 or coalesce(p_actual_work_minutes, 0) < 0 then
    raise exception 'Attendance minutes cannot be negative';
  end if;

  if p_segments is null or jsonb_typeof(p_segments) <> 'array' then
    raise exception 'Attendance segments must be a JSON array';
  end if;

  if jsonb_array_length(p_segments) > 100 then
    raise exception 'Attendance segment limit exceeded';
  end if;

  select sa.* into target_account
  from public.staff_accounts sa
  join public.employees e
    on e.id = sa.employee_id
   and e.user_id = sa.user_id
  where sa.auth_user_id = p_staff_auth_user_id
    and sa.is_active
    and e.is_active
  for update of sa;

  if not found then
    raise exception 'Active staff account not found';
  end if;

  select pe.id into latest_event_id
  from public.punch_events pe
  where pe.user_id = target_account.user_id
    and pe.employee_id = target_account.employee_id
    and pe.staff_account_id = target_account.id
    and pe.work_date = p_work_date
  order by pe.occurred_at desc, pe.created_at desc, pe.id desc
  limit 1;

  if latest_event_id is distinct from p_latest_punch_event_id then
    raise exception 'Punch snapshot conflict';
  end if;

  select ss.id into target_shift_id
  from public.schedule_shifts ss
  join public.schedule_weeks sw
    on sw.id = ss.schedule_week_id
   and sw.user_id = ss.user_id
  where ss.user_id = target_account.user_id
    and ss.employee_id = target_account.employee_id
    and ss.work_date = p_work_date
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
    target_account.user_id,
    target_account.employee_id,
    p_work_date,
    'worked',
    p_actual_break_minutes,
    coalesce(p_actual_work_minutes, 0),
    coalesce(p_actual_work_minutes, 0),
    'staff',
    p_calculation_status,
    'unreviewed',
    target_shift_id,
    coalesce(p_anomaly_codes, '{}'::text[]),
    p_actual_break_minutes,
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
    attendance_source = case
      when public.attendance_days.attendance_source in ('manual', 'mixed') then 'mixed'
      else 'staff'
    end,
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

  return saved_day;
end;
$$;

revoke all on function public.apply_staff_attendance_snapshot(
  uuid, date, uuid, text, text[], integer, integer, jsonb
) from public, anon, authenticated;
grant execute on function public.apply_staff_attendance_snapshot(
  uuid, date, uuid, text, text[], integer, integer, jsonb
) to service_role;
