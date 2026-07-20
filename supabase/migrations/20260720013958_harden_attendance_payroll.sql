revoke all on function public.handle_new_user() from public, anon, authenticated;

create index if not exists attendance_days_employee_user_idx
  on public.attendance_days(employee_id, user_id);
create index if not exists attendance_segments_day_user_idx
  on public.attendance_segments(attendance_day_id, user_id);
create index if not exists attendance_segments_user_idx
  on public.attendance_segments(user_id);
create index if not exists compensation_employee_user_idx
  on public.employee_compensation_rates(employee_id, user_id);
create index if not exists payroll_entries_employee_user_idx
  on public.payroll_entries(employee_id, user_id);
create index if not exists payroll_entries_period_user_idx
  on public.payroll_entries(payroll_period_id, user_id);
create index if not exists payroll_entries_user_idx
  on public.payroll_entries(user_id);

drop policy if exists "profiles select own" on public.profiles;
drop policy if exists "profiles insert own" on public.profiles;
drop policy if exists "profiles update own" on public.profiles;
drop policy if exists "profiles delete own" on public.profiles;

create policy "profiles select own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "profiles insert own" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "profiles update own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);
create policy "profiles delete own" on public.profiles
  for delete to authenticated using ((select auth.uid()) = id);

drop policy if exists "employees select own" on public.employees;
drop policy if exists "employees insert own" on public.employees;
drop policy if exists "employees update own" on public.employees;
drop policy if exists "employees delete own" on public.employees;

create policy "employees select own" on public.employees
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "employees insert own" on public.employees
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "employees update own" on public.employees
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "employees delete own" on public.employees
  for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "attendance records select own" on public.attendance_records;
drop policy if exists "attendance records insert own" on public.attendance_records;
drop policy if exists "attendance records update own" on public.attendance_records;
drop policy if exists "attendance records delete own" on public.attendance_records;

create policy "attendance records select own" on public.attendance_records
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "attendance records insert own" on public.attendance_records
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "attendance records update own" on public.attendance_records
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "attendance records delete own" on public.attendance_records
  for delete to authenticated using ((select auth.uid()) = user_id);
