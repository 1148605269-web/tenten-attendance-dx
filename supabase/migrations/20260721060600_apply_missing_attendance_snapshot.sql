create or replace function public.apply_missing_attendance_snapshot(
  p_staff_auth_user_id uuid,
  p_work_date date,
  p_schedule_shift_id uuid,
  p_anomaly_codes text[]
)
returns public.attendance_days
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_account public.staff_accounts%rowtype;
  existing_day public.attendance_days%rowtype;
  saved_day public.attendance_days%rowtype;
begin
  select sa.* into target_account
  from public.staff_accounts sa
  join public.employees e
    on e.id = sa.employee_id
   and e.user_id = sa.user_id
  where sa.auth_user_id = p_staff_auth_user_id
    and sa.is_active
    and e.is_active;

  if not found then
    raise exception 'Active staff account not found';
  end if;

  if not exists (
    select 1
    from public.schedule_shifts ss
    join public.schedule_weeks sw
      on sw.id = ss.schedule_week_id
     and sw.user_id = ss.user_id
    where ss.id = p_schedule_shift_id
      and ss.user_id = target_account.user_id
      and ss.employee_id = target_account.employee_id
      and ss.work_date = p_work_date
      and not ss.is_day_off
      and sw.status = 'published'
  ) then
    raise exception 'Published work shift not found';
  end if;

  if exists (
    select 1 from public.punch_events pe
    where pe.user_id = target_account.user_id
      and pe.employee_id = target_account.employee_id
      and pe.work_date = p_work_date
  ) then
    raise exception 'Punch events already exist for this date';
  end if;

  select * into existing_day
  from public.attendance_days ad
  where ad.user_id = target_account.user_id
    and ad.employee_id = target_account.employee_id
    and ad.work_date = p_work_date
  for update;

  if found and existing_day.attendance_source in ('manual', 'mixed') then
    raise exception 'Manual attendance already exists for this date';
  end if;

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
    'absent',
    0,
    0,
    0,
    'staff',
    'needs_review',
    'unreviewed',
    p_schedule_shift_id,
    coalesce(p_anomaly_codes, array['missing_clock_in', 'scheduled_no_attendance']),
    0,
    now()
  )
  on conflict (user_id, employee_id, work_date) do update
  set
    day_status = 'absent',
    break_minutes = 0,
    actual_work_minutes = 0,
    payable_work_minutes = case
      when public.attendance_days.manual_adjusted
        then public.attendance_days.payable_work_minutes
      else 0
    end,
    attendance_source = 'staff',
    calculation_status = 'needs_review',
    review_status = 'unreviewed',
    schedule_shift_id = excluded.schedule_shift_id,
    anomaly_codes = excluded.anomaly_codes,
    actual_break_minutes = 0,
    staff_calculated_at = excluded.staff_calculated_at,
    updated_at = now()
  returning * into saved_day;

  delete from public.attendance_segments
  where user_id = saved_day.user_id
    and attendance_day_id = saved_day.id;

  return saved_day;
end;
$$;

revoke all on function public.apply_missing_attendance_snapshot(
  uuid, date, uuid, text[]
) from public, anon, authenticated;
grant execute on function public.apply_missing_attendance_snapshot(
  uuid, date, uuid, text[]
) to service_role;

create or replace function public.apply_attendance_reconciliation_batch(
  p_entries jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  entry jsonb;
  applied_count integer := 0;
begin
  if p_entries is null or jsonb_typeof(p_entries) <> 'array' then
    raise exception 'Reconciliation entries must be a JSON array';
  end if;

  if jsonb_array_length(p_entries) > 1000 then
    raise exception 'Reconciliation entry limit exceeded';
  end if;

  for entry in select value from jsonb_array_elements(p_entries) loop
    if entry ->> 'kind' = 'punch' then
      perform public.apply_staff_attendance_snapshot(
        (entry ->> 'staff_auth_user_id')::uuid,
        (entry ->> 'work_date')::date,
        (entry ->> 'latest_punch_event_id')::uuid,
        entry ->> 'calculation_status',
        array(
          select jsonb_array_elements_text(
            coalesce(entry -> 'anomaly_codes', '[]'::jsonb)
          )
        ),
        coalesce((entry ->> 'actual_break_minutes')::integer, 0),
        (entry ->> 'actual_work_minutes')::integer,
        coalesce(entry -> 'segments', '[]'::jsonb)
      );
    elsif entry ->> 'kind' = 'missing' then
      perform public.apply_missing_attendance_snapshot(
        (entry ->> 'staff_auth_user_id')::uuid,
        (entry ->> 'work_date')::date,
        (entry ->> 'schedule_shift_id')::uuid,
        array(
          select jsonb_array_elements_text(
            coalesce(entry -> 'anomaly_codes', '[]'::jsonb)
          )
        )
      );
    else
      raise exception 'Invalid reconciliation entry kind';
    end if;
    applied_count := applied_count + 1;
  end loop;

  return jsonb_build_object('applied', applied_count);
end;
$$;

revoke all on function public.apply_attendance_reconciliation_batch(jsonb)
  from public, anon, authenticated;
grant execute on function public.apply_attendance_reconciliation_batch(jsonb)
  to service_role;

grant select on
  public.attendance_days,
  public.attendance_segments,
  public.payroll_periods
to service_role;
