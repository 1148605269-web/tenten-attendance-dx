create or replace function public.replace_schedule_draft(
  p_schedule_week_id uuid,
  p_expected_revision integer,
  p_shifts jsonb
)
returns public.schedule_weeks
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_week public.schedule_weeks%rowtype;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required';
  end if;

  if p_shifts is null or jsonb_typeof(p_shifts) <> 'array' then
    raise exception 'Schedule shifts must be a JSON array';
  end if;

  if jsonb_array_length(p_shifts) > 1000 then
    raise exception 'Schedule shift limit exceeded';
  end if;

  select * into target_week
  from public.schedule_weeks
  where id = p_schedule_week_id
    and user_id = (select auth.uid())
    and status = 'draft'
  for update;

  if not found then
    raise exception 'Schedule draft not found';
  end if;

  if target_week.revision <> p_expected_revision then
    raise exception 'Schedule revision conflict';
  end if;

  delete from public.schedule_shifts
  where schedule_week_id = target_week.id
    and user_id = target_week.user_id;

  insert into public.schedule_shifts (
    user_id,
    schedule_week_id,
    employee_id,
    work_date,
    planned_start,
    planned_end,
    planned_break_minutes,
    is_day_off
  )
  select
    target_week.user_id,
    target_week.id,
    shift.employee_id,
    shift.work_date,
    shift.planned_start,
    shift.planned_end,
    coalesce(shift.planned_break_minutes, 0),
    coalesce(shift.is_day_off, false)
  from jsonb_to_recordset(p_shifts) as shift(
    employee_id uuid,
    work_date date,
    planned_start time,
    planned_end time,
    planned_break_minutes integer,
    is_day_off boolean
  );

  update public.schedule_weeks
  set updated_at = now()
  where id = target_week.id
  returning * into target_week;

  return target_week;
end;
$$;

revoke all on function public.replace_schedule_draft(uuid, integer, jsonb)
  from public, anon;
grant execute on function public.replace_schedule_draft(uuid, integer, jsonb)
  to authenticated;
