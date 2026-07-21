create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  created_at timestamptz default now()
);

create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  employee_id text not null,
  name text not null,
  role text,
  created_at timestamptz default now(),
  unique (user_id, employee_id)
);

create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  employee_id text not null,
  name text not null,
  date date not null,
  shift_start time,
  shift_end time,
  clock_in time,
  clock_out time,
  break_minutes int default 0,
  status text not null,
  work_minutes int default 0,
  work_hours numeric default 0,
  anomaly_types text[] default '{}',
  anomaly_label text,
  severity text,
  memo text,
  created_at timestamptz default now()
);

create index if not exists employees_user_id_idx on public.employees(user_id);
create index if not exists attendance_records_user_id_date_idx
  on public.attendance_records(user_id, date desc);
create index if not exists attendance_records_user_id_employee_id_idx
  on public.attendance_records(user_id, employee_id);
create index if not exists attendance_records_user_id_severity_idx
  on public.attendance_records(user_id, severity);

alter table public.profiles enable row level security;
alter table public.employees enable row level security;
alter table public.attendance_records enable row level security;

drop policy if exists "profiles select own" on public.profiles;
create policy "profiles select own"
  on public.profiles for select
  using (id = auth.uid());

drop policy if exists "profiles insert own" on public.profiles;
create policy "profiles insert own"
  on public.profiles for insert
  with check (id = auth.uid());

drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own"
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

drop policy if exists "profiles delete own" on public.profiles;
create policy "profiles delete own"
  on public.profiles for delete
  using (id = auth.uid());

drop policy if exists "employees select own" on public.employees;
create policy "employees select own"
  on public.employees for select
  using (user_id = auth.uid());

drop policy if exists "employees insert own" on public.employees;
create policy "employees insert own"
  on public.employees for insert
  with check (user_id = auth.uid());

drop policy if exists "employees update own" on public.employees;
create policy "employees update own"
  on public.employees for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "employees delete own" on public.employees;
create policy "employees delete own"
  on public.employees for delete
  using (user_id = auth.uid());

drop policy if exists "attendance records select own" on public.attendance_records;
create policy "attendance records select own"
  on public.attendance_records for select
  using (user_id = auth.uid());

drop policy if exists "attendance records insert own" on public.attendance_records;
create policy "attendance records insert own"
  on public.attendance_records for insert
  with check (user_id = auth.uid());

drop policy if exists "attendance records update own" on public.attendance_records;
create policy "attendance records update own"
  on public.attendance_records for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "attendance records delete own" on public.attendance_records;
create policy "attendance records delete own"
  on public.attendance_records for delete
  using (user_id = auth.uid());

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'display_name', '')
  )
  on conflict (id) do update
  set email = excluded.email;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 考勤录入、工资标准、工资锁定和年度报表所需的增量结构位于：
-- supabase/migrations/20260720013844_attendance_payroll.sql
-- supabase/migrations/20260720013958_harden_attendance_payroll.sql
-- supabase/migrations/20260721043412_staff_punch_scheduling.sql
-- supabase/migrations/20260721050942_sync_staff_account_status.sql
-- supabase/migrations/20260721052114_replace_schedule_draft.sql
-- supabase/migrations/20260721055300_apply_staff_attendance_snapshot.sql
-- supabase/migrations/20260721060600_apply_missing_attendance_snapshot.sql
-- supabase/migrations/20260721063500_review_correction_request.sql
-- supabase/migrations/20260721070000_payable_work_review.sql
-- 新环境先执行本文件，再按顺序执行迁移文件；已有环境只执行尚未执行的迁移。
