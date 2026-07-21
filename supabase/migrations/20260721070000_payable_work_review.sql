alter table public.attendance_days
  add column if not exists payable_review_status text not null default 'unreviewed'
    check (payable_review_status in ('unreviewed', 'reviewed')),
  add column if not exists payable_reviewed_at timestamptz,
  add column if not exists payable_reviewed_by_auth_user_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'attendance_days_payable_reviewer_fkey'
      and conrelid = 'public.attendance_days'::regclass
  ) then
    alter table public.attendance_days
      add constraint attendance_days_payable_reviewer_fkey
      foreign key (payable_reviewed_by_auth_user_id)
      references auth.users(id) on delete restrict;
  end if;
end;
$$;

update public.attendance_days
set
  payable_review_status = 'reviewed',
  payable_reviewed_at = coalesce(updated_at, now()),
  payable_reviewed_by_auth_user_id = user_id
where attendance_source = 'manual'
  and day_status <> 'pending';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'attendance_days_payable_review_state_check'
      and conrelid = 'public.attendance_days'::regclass
  ) then
    alter table public.attendance_days
      add constraint attendance_days_payable_review_state_check check (
        (
          payable_review_status = 'unreviewed'
          and payable_reviewed_at is null
          and payable_reviewed_by_auth_user_id is null
        )
        or
        (
          payable_review_status = 'reviewed'
          and payable_reviewed_at is not null
          and payable_reviewed_by_auth_user_id is not null
        )
      );
  end if;
end;
$$;

create or replace function public.reset_payable_review_after_recalculation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (
    new.actual_work_minutes is distinct from old.actual_work_minutes
    or new.payable_work_minutes is distinct from old.payable_work_minutes
    or new.calculation_status is distinct from old.calculation_status
    or new.anomaly_codes is distinct from old.anomaly_codes
  )
  and new.payable_review_status is not distinct from old.payable_review_status
  and new.payable_reviewed_at is not distinct from old.payable_reviewed_at
  then
    new.payable_review_status := 'unreviewed';
    new.payable_reviewed_at := null;
    new.payable_reviewed_by_auth_user_id := null;
  end if;
  return new;
end;
$$;

drop trigger if exists attendance_days_reset_payable_review on public.attendance_days;
create trigger attendance_days_reset_payable_review
  before update on public.attendance_days
  for each row execute function public.reset_payable_review_after_recalculation();

create or replace function public.review_payable_work_day(
  p_attendance_day_id uuid,
  p_new_minutes integer,
  p_reason text default null
)
returns public.attendance_days
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_day public.attendance_days%rowtype;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required';
  end if;
  if p_new_minutes is null or p_new_minutes < 0 then
    raise exception 'Payable work minutes cannot be negative';
  end if;

  select * into target_day
  from public.attendance_days
  where id = p_attendance_day_id
    and user_id = (select auth.uid())
  for update;
  if not found then
    raise exception 'Attendance day not found';
  end if;
  if target_day.day_status = 'pending' then
    raise exception 'Pending attendance cannot be reviewed';
  end if;
  if target_day.calculation_status <> 'ready' then
    raise exception 'Attendance calculation requires review';
  end if;
  if cardinality(target_day.anomaly_codes) > 0
     and target_day.review_status <> 'reviewed' then
    raise exception 'Attendance anomalies require review';
  end if;
  if p_new_minutes <> target_day.payable_work_minutes
     and nullif(btrim(p_reason), '') is null then
    raise exception 'Payable work adjustment requires a reason';
  end if;

  if p_new_minutes <> target_day.payable_work_minutes then
    insert into public.payable_work_adjustments (
      user_id,
      employee_id,
      attendance_day_id,
      previous_minutes,
      new_minutes,
      reason,
      created_by_auth_user_id
    ) values (
      target_day.user_id,
      target_day.employee_id,
      target_day.id,
      target_day.payable_work_minutes,
      p_new_minutes,
      btrim(p_reason),
      (select auth.uid())
    );
  end if;

  update public.attendance_days
  set
    payable_work_minutes = p_new_minutes,
    manual_adjusted = p_new_minutes <> actual_work_minutes,
    payable_review_status = 'reviewed',
    payable_reviewed_at = now(),
    payable_reviewed_by_auth_user_id = (select auth.uid()),
    updated_at = now()
  where id = target_day.id
  returning * into target_day;

  return target_day;
end;
$$;

create or replace function public.confirm_normal_payable_work(
  p_attendance_day_ids uuid[]
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_id uuid;
  target_day public.attendance_days%rowtype;
  confirmed_count integer := 0;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required';
  end if;
  if coalesce(cardinality(p_attendance_day_ids), 0) > 1000 then
    raise exception 'Payable review batch limit exceeded';
  end if;

  foreach target_id in array coalesce(p_attendance_day_ids, '{}'::uuid[]) loop
    select * into target_day
    from public.attendance_days
    where id = target_id
      and user_id = (select auth.uid())
    for update;
    if not found then
      raise exception 'Attendance day not found';
    end if;
    if target_day.day_status = 'pending'
       or target_day.calculation_status <> 'ready'
       or cardinality(target_day.anomaly_codes) > 0 then
      raise exception 'Only normal calculated attendance can be batch reviewed';
    end if;
    perform public.review_payable_work_day(
      target_day.id,
      target_day.actual_work_minutes,
      '批量按实际工时确认 / 実働時間で一括確認'
    );
    confirmed_count := confirmed_count + 1;
  end loop;
  return confirmed_count;
end;
$$;

create or replace function public.confirm_payroll_period(p_period_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  target_period public.payroll_periods%rowtype;
  first_day date;
  last_day date;
begin
  select * into target_period
  from public.payroll_periods
  where id = p_period_id and user_id = (select auth.uid())
  for update;

  if not found then
    raise exception 'Payroll period not found';
  end if;
  if target_period.status = 'confirmed' then
    return;
  end if;

  first_day := target_period.payroll_month;
  last_day := (target_period.payroll_month + interval '1 month - 1 day')::date;

  if exists (
    select 1
    from public.employees e
    cross join generate_series(first_day, last_day, interval '1 day') as days(work_date)
    where e.user_id = target_period.user_id
      and e.is_active
      and not exists (
        select 1 from public.attendance_days d
        where d.user_id = e.user_id
          and d.employee_id = e.id
          and d.work_date = days.work_date::date
          and d.day_status <> 'pending'
      )
  ) then
    raise exception 'Attendance is incomplete';
  end if;

  if exists (
    select 1 from public.attendance_days d
    where d.user_id = target_period.user_id
      and d.work_date between first_day and last_day
      and d.day_status <> 'pending'
      and d.calculation_status <> 'ready'
  ) then
    raise exception 'Attendance calculation requires review';
  end if;

  if exists (
    select 1 from public.attendance_days d
    where d.user_id = target_period.user_id
      and d.work_date between first_day and last_day
      and cardinality(d.anomaly_codes) > 0
      and d.review_status <> 'reviewed'
  ) then
    raise exception 'Attendance anomalies require review';
  end if;

  if exists (
    select 1 from public.attendance_days d
    where d.user_id = target_period.user_id
      and d.work_date between first_day and last_day
      and d.day_status <> 'pending'
      and d.payable_review_status <> 'reviewed'
  ) then
    raise exception 'Payable work requires review';
  end if;

  if exists (
    select 1 from public.employees e
    where e.user_id = target_period.user_id
      and e.is_active
      and not exists (
        select 1 from public.employee_compensation_rates r
        where r.user_id = e.user_id
          and r.employee_id = e.id
          and r.effective_month <= target_period.payroll_month
      )
  ) then
    raise exception 'Compensation rate is missing';
  end if;

  if exists (
    select 1 from public.employees e
    where e.user_id = target_period.user_id
      and e.is_active
      and not exists (
        select 1 from public.payroll_entries pe
        where pe.user_id = e.user_id
          and pe.employee_id = e.id
          and pe.payroll_period_id = target_period.id
      )
  ) then
    raise exception 'Payroll entries are incomplete';
  end if;

  update public.payroll_periods
  set status = 'confirmed', confirmed_at = now(), updated_at = now()
  where id = target_period.id and user_id = target_period.user_id;
end;
$$;

revoke all on function public.review_payable_work_day(uuid, integer, text)
  from public, anon;
grant execute on function public.review_payable_work_day(uuid, integer, text)
  to authenticated;

revoke all on function public.confirm_normal_payable_work(uuid[])
  from public, anon;
grant execute on function public.confirm_normal_payable_work(uuid[])
  to authenticated;
