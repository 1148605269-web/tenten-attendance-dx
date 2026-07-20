alter table public.employees
  add column if not exists is_active boolean not null default true,
  add column if not exists updated_at timestamptz not null default now();

create unique index if not exists employees_id_user_id_uidx
  on public.employees(id, user_id);

create table if not exists public.employee_compensation_rates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  employee_id uuid not null,
  employment_type text not null check (employment_type in ('hourly', 'salaried')),
  hourly_rate_yen integer,
  monthly_salary_yen integer,
  required_monthly_minutes integer,
  overtime_hourly_rate_yen integer,
  effective_month date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (employee_id, user_id)
    references public.employees(id, user_id) on delete cascade,
  unique (user_id, employee_id, effective_month),
  check (effective_month = date_trunc('month', effective_month)::date),
  check (
    (employment_type = 'hourly'
      and hourly_rate_yen is not null and hourly_rate_yen >= 0
      and monthly_salary_yen is null
      and required_monthly_minutes is null
      and overtime_hourly_rate_yen is null)
    or
    (employment_type = 'salaried'
      and hourly_rate_yen is null
      and monthly_salary_yen is not null and monthly_salary_yen >= 0
      and required_monthly_minutes is not null and required_monthly_minutes >= 0
      and overtime_hourly_rate_yen is not null and overtime_hourly_rate_yen >= 0)
  )
);

create table if not exists public.attendance_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  employee_id uuid not null,
  work_date date not null,
  day_status text not null default 'pending'
    check (day_status in ('pending', 'worked', 'rest', 'absent')),
  break_minutes integer not null default 0 check (break_minutes >= 0),
  actual_work_minutes integer not null default 0 check (actual_work_minutes >= 0),
  payable_work_minutes integer not null default 0 check (payable_work_minutes >= 0),
  manual_adjusted boolean not null default false,
  handwritten_correction boolean not null default false,
  memo text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (employee_id, user_id)
    references public.employees(id, user_id) on delete cascade,
  unique (user_id, employee_id, work_date),
  unique (id, user_id)
);

create table if not exists public.attendance_segments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  attendance_day_id uuid not null,
  position integer not null check (position >= 0),
  clock_in time not null,
  clock_out time not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (attendance_day_id, user_id)
    references public.attendance_days(id, user_id) on delete cascade,
  unique (attendance_day_id, position),
  check (clock_out > clock_in)
);

create table if not exists public.payroll_periods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  payroll_month date not null,
  status text not null default 'draft' check (status in ('draft', 'confirmed')),
  confirmed_at timestamptz,
  unlocked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, payroll_month),
  unique (id, user_id),
  check (payroll_month = date_trunc('month', payroll_month)::date)
);

create table if not exists public.payroll_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  payroll_period_id uuid not null,
  employee_id uuid not null,
  employment_type_snapshot text not null
    check (employment_type_snapshot in ('hourly', 'salaried')),
  hourly_rate_yen_snapshot integer,
  monthly_salary_yen_snapshot integer,
  required_monthly_minutes_snapshot integer,
  overtime_hourly_rate_yen_snapshot integer,
  actual_work_minutes integer not null default 0 check (actual_work_minutes >= 0),
  payable_work_minutes integer not null default 0 check (payable_work_minutes >= 0),
  overtime_minutes integer not null default 0 check (overtime_minutes >= 0),
  base_pay_yen integer not null default 0 check (base_pay_yen >= 0),
  overtime_pay_yen integer not null default 0 check (overtime_pay_yen >= 0),
  absence_deduction_yen integer not null default 0 check (absence_deduction_yen >= 0),
  absence_deduction_memo text,
  gross_pay_yen integer not null default 0 check (gross_pay_yen >= 0),
  calculated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (payroll_period_id, user_id)
    references public.payroll_periods(id, user_id) on delete cascade,
  foreign key (employee_id, user_id)
    references public.employees(id, user_id) on delete restrict,
  unique (payroll_period_id, employee_id)
);

create index if not exists compensation_user_employee_month_idx
  on public.employee_compensation_rates(user_id, employee_id, effective_month desc);
create index if not exists attendance_days_user_date_idx
  on public.attendance_days(user_id, work_date, employee_id);
create index if not exists attendance_segments_day_idx
  on public.attendance_segments(attendance_day_id, position);
create index if not exists payroll_periods_user_month_idx
  on public.payroll_periods(user_id, payroll_month desc);
create index if not exists payroll_entries_period_employee_idx
  on public.payroll_entries(payroll_period_id, employee_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists employees_set_updated_at on public.employees;
create trigger employees_set_updated_at
  before update on public.employees
  for each row execute function public.set_updated_at();

drop trigger if exists compensation_set_updated_at on public.employee_compensation_rates;
create trigger compensation_set_updated_at
  before update on public.employee_compensation_rates
  for each row execute function public.set_updated_at();

drop trigger if exists attendance_days_set_updated_at on public.attendance_days;
create trigger attendance_days_set_updated_at
  before update on public.attendance_days
  for each row execute function public.set_updated_at();

drop trigger if exists attendance_segments_set_updated_at on public.attendance_segments;
create trigger attendance_segments_set_updated_at
  before update on public.attendance_segments
  for each row execute function public.set_updated_at();

drop trigger if exists payroll_periods_set_updated_at on public.payroll_periods;
create trigger payroll_periods_set_updated_at
  before update on public.payroll_periods
  for each row execute function public.set_updated_at();

drop trigger if exists payroll_entries_set_updated_at on public.payroll_entries;
create trigger payroll_entries_set_updated_at
  before update on public.payroll_entries
  for each row execute function public.set_updated_at();

create or replace function public.assert_attendance_month_unlocked()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  target_user_id uuid;
  target_date date;
begin
  target_user_id := coalesce(new.user_id, old.user_id);
  target_date := coalesce(new.work_date, old.work_date);

  if exists (
    select 1 from public.payroll_periods p
    where p.user_id = target_user_id
      and p.payroll_month = date_trunc('month', target_date)::date
      and p.status = 'confirmed'
  ) then
    raise exception 'This payroll month is confirmed and locked';
  end if;

  return coalesce(new, old);
end;
$$;

create or replace function public.assert_segment_month_unlocked()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  target_day_id uuid;
  target_user_id uuid;
begin
  target_day_id := coalesce(new.attendance_day_id, old.attendance_day_id);
  target_user_id := coalesce(new.user_id, old.user_id);

  if exists (
    select 1
    from public.attendance_days d
    join public.payroll_periods p
      on p.user_id = d.user_id
     and p.payroll_month = date_trunc('month', d.work_date)::date
    where d.id = target_day_id
      and d.user_id = target_user_id
      and p.status = 'confirmed'
  ) then
    raise exception 'This payroll month is confirmed and locked';
  end if;

  return coalesce(new, old);
end;
$$;

create or replace function public.assert_payroll_entry_unlocked()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  target_period_id uuid;
  target_user_id uuid;
begin
  target_period_id := coalesce(new.payroll_period_id, old.payroll_period_id);
  target_user_id := coalesce(new.user_id, old.user_id);

  if exists (
    select 1 from public.payroll_periods p
    where p.id = target_period_id
      and p.user_id = target_user_id
      and p.status = 'confirmed'
  ) then
    raise exception 'This payroll month is confirmed and locked';
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists attendance_days_unlocked on public.attendance_days;
create trigger attendance_days_unlocked
  before insert or update or delete on public.attendance_days
  for each row execute function public.assert_attendance_month_unlocked();

drop trigger if exists attendance_segments_unlocked on public.attendance_segments;
create trigger attendance_segments_unlocked
  before insert or update or delete on public.attendance_segments
  for each row execute function public.assert_segment_month_unlocked();

drop trigger if exists payroll_entries_unlocked on public.payroll_entries;
create trigger payroll_entries_unlocked
  before insert or update or delete on public.payroll_entries
  for each row execute function public.assert_payroll_entry_unlocked();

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

create or replace function public.unlock_payroll_period(p_period_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.payroll_periods
  set status = 'draft', confirmed_at = null, unlocked_at = now(), updated_at = now()
  where id = p_period_id and user_id = (select auth.uid());

  if not found then
    raise exception 'Payroll period not found';
  end if;
end;
$$;

alter table public.employee_compensation_rates enable row level security;
alter table public.attendance_days enable row level security;
alter table public.attendance_segments enable row level security;
alter table public.payroll_periods enable row level security;
alter table public.payroll_entries enable row level security;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'employee_compensation_rates',
    'attendance_days',
    'attendance_segments',
    'payroll_periods',
    'payroll_entries'
  ] loop
    execute format('drop policy if exists %I on public.%I', table_name || '_select_own', table_name);
    execute format(
      'create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)',
      table_name || '_select_own', table_name
    );
    execute format('drop policy if exists %I on public.%I', table_name || '_insert_own', table_name);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)',
      table_name || '_insert_own', table_name
    );
    execute format('drop policy if exists %I on public.%I', table_name || '_update_own', table_name);
    execute format(
      'create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      table_name || '_update_own', table_name
    );
    execute format('drop policy if exists %I on public.%I', table_name || '_delete_own', table_name);
    execute format(
      'create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id)',
      table_name || '_delete_own', table_name
    );
  end loop;
end;
$$;

grant select, insert, update, delete on
  public.employee_compensation_rates,
  public.attendance_days,
  public.attendance_segments,
  public.payroll_periods,
  public.payroll_entries
to authenticated;

revoke all on function public.confirm_payroll_period(uuid) from public, anon;
revoke all on function public.unlock_payroll_period(uuid) from public, anon;
grant execute on function public.confirm_payroll_period(uuid) to authenticated;
grant execute on function public.unlock_payroll_period(uuid) to authenticated;
