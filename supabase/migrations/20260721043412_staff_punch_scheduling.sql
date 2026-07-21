create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

create unique index if not exists attendance_days_id_user_employee_uidx
  on public.attendance_days(id, user_id, employee_id);

create table if not exists public.attendance_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  store_login_code text not null unique,
  allowed_public_ip inet,
  timezone text not null default 'Asia/Tokyo'
    check (timezone = 'Asia/Tokyo'),
  late_tolerance_minutes integer not null default 5
    check (late_tolerance_minutes between 0 and 1440),
  early_tolerance_minutes integer not null default 5
    check (early_tolerance_minutes between 0 and 1440),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.staff_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  employee_id uuid not null,
  auth_user_id uuid unique references auth.users(id) on delete set null,
  login_alias text unique,
  is_active boolean not null default true,
  failed_login_attempts integer not null default 0
    check (failed_login_attempts >= 0),
  locked_until timestamptz,
  activated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (employee_id, user_id)
    references public.employees(id, user_id) on delete cascade,
  unique (user_id, employee_id),
  unique (id, user_id),
  unique (id, user_id, employee_id)
);

create table if not exists public.staff_invites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  employee_id uuid not null,
  staff_account_id uuid not null,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_by_auth_user_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  foreign key (employee_id, user_id)
    references public.employees(id, user_id) on delete cascade,
  foreign key (staff_account_id, user_id, employee_id)
    references public.staff_accounts(id, user_id, employee_id) on delete cascade,
  check (expires_at > created_at)
);

create table if not exists public.schedule_weeks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null,
  revision integer not null check (revision > 0),
  status text not null default 'draft'
    check (status in ('draft', 'published', 'superseded')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, week_start, revision),
  unique (id, user_id),
  check (extract(isodow from week_start) = 1),
  check (
    (status = 'draft' and published_at is null)
    or (status in ('published', 'superseded') and published_at is not null)
  )
);

create unique index if not exists schedule_weeks_one_draft_idx
  on public.schedule_weeks(user_id, week_start)
  where status = 'draft';
create unique index if not exists schedule_weeks_one_published_idx
  on public.schedule_weeks(user_id, week_start)
  where status = 'published';

create table if not exists public.schedule_shifts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  schedule_week_id uuid not null,
  employee_id uuid not null,
  work_date date not null,
  planned_start time,
  planned_end time,
  planned_break_minutes integer not null default 0
    check (planned_break_minutes >= 0),
  is_day_off boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (schedule_week_id, user_id)
    references public.schedule_weeks(id, user_id) on delete cascade,
  foreign key (employee_id, user_id)
    references public.employees(id, user_id) on delete cascade,
  unique (schedule_week_id, employee_id, work_date),
  unique (id, user_id),
  unique (id, user_id, employee_id),
  check (
    (is_day_off and planned_start is null and planned_end is null and planned_break_minutes = 0)
    or
    (not is_day_off and planned_start is not null and planned_end is not null and planned_end > planned_start)
  )
);

create table if not exists public.employee_schedule_reads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  employee_id uuid not null,
  staff_account_id uuid not null,
  schedule_week_id uuid not null,
  read_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (employee_id, user_id)
    references public.employees(id, user_id) on delete cascade,
  foreign key (staff_account_id, user_id, employee_id)
    references public.staff_accounts(id, user_id, employee_id) on delete cascade,
  foreign key (schedule_week_id, user_id)
    references public.schedule_weeks(id, user_id) on delete cascade,
  unique (staff_account_id, schedule_week_id)
);

create table if not exists public.punch_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  employee_id uuid not null,
  staff_account_id uuid not null,
  work_date date not null,
  event_type text not null
    check (event_type in ('clock_in', 'break_start', 'break_end', 'clock_out')),
  occurred_at timestamptz not null default now(),
  source_ip inet not null,
  request_id uuid not null,
  created_by_auth_user_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  foreign key (employee_id, user_id)
    references public.employees(id, user_id) on delete cascade,
  foreign key (staff_account_id, user_id, employee_id)
    references public.staff_accounts(id, user_id, employee_id) on delete cascade,
  unique (user_id, staff_account_id, request_id),
  unique (id, user_id),
  unique (id, user_id, employee_id),
  check ((occurred_at at time zone 'Asia/Tokyo')::date = work_date)
);

create table if not exists public.correction_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  employee_id uuid not null,
  staff_account_id uuid not null,
  target_punch_event_id uuid,
  work_date date not null,
  requested_event_type text not null
    check (requested_event_type in ('clock_in', 'break_start', 'break_end', 'clock_out')),
  requested_at timestamptz not null,
  reason text not null check (length(btrim(reason)) > 0),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  owner_effective_at timestamptz,
  review_note text,
  reviewed_by_auth_user_id uuid references auth.users(id) on delete restrict,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (employee_id, user_id)
    references public.employees(id, user_id) on delete cascade,
  foreign key (staff_account_id, user_id, employee_id)
    references public.staff_accounts(id, user_id, employee_id) on delete cascade,
  foreign key (target_punch_event_id, user_id, employee_id)
    references public.punch_events(id, user_id, employee_id) on delete restrict,
  unique (id, user_id, employee_id),
  check ((requested_at at time zone 'Asia/Tokyo')::date = work_date),
  check (
    (status = 'pending' and reviewed_at is null and reviewed_by_auth_user_id is null)
    or
    (status = 'approved' and reviewed_at is not null and reviewed_by_auth_user_id is not null and owner_effective_at is not null)
    or
    (status = 'rejected' and reviewed_at is not null and reviewed_by_auth_user_id is not null)
  )
);

create table if not exists public.punch_event_adjustments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  employee_id uuid not null,
  work_date date not null,
  original_punch_event_id uuid,
  correction_request_id uuid,
  supersedes_adjustment_id uuid unique,
  event_type text not null
    check (event_type in ('clock_in', 'break_start', 'break_end', 'clock_out')),
  effective_at timestamptz not null,
  source text not null
    check (source in ('correction_approved', 'owner_manual')),
  reason text not null check (length(btrim(reason)) > 0),
  created_by_auth_user_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  foreign key (employee_id, user_id)
    references public.employees(id, user_id) on delete cascade,
  foreign key (original_punch_event_id, user_id, employee_id)
    references public.punch_events(id, user_id, employee_id) on delete restrict,
  foreign key (correction_request_id, user_id, employee_id)
    references public.correction_requests(id, user_id, employee_id) on delete restrict,
  foreign key (supersedes_adjustment_id, user_id)
    references public.punch_event_adjustments(id, user_id) on delete restrict,
  unique (id, user_id),
  check ((effective_at at time zone 'Asia/Tokyo')::date = work_date)
);

create table if not exists public.payable_work_adjustments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  employee_id uuid not null,
  attendance_day_id uuid not null,
  previous_minutes integer not null check (previous_minutes >= 0),
  new_minutes integer not null check (new_minutes >= 0),
  reason text not null check (length(btrim(reason)) > 0),
  created_by_auth_user_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  foreign key (employee_id, user_id)
    references public.employees(id, user_id) on delete cascade,
  foreign key (attendance_day_id, user_id, employee_id)
    references public.attendance_days(id, user_id, employee_id) on delete restrict
);

alter table public.attendance_days
  add column if not exists attendance_source text not null default 'manual'
    check (attendance_source in ('manual', 'staff', 'mixed')),
  add column if not exists calculation_status text not null default 'ready'
    check (calculation_status in ('not_started', 'in_progress', 'ready', 'needs_review')),
  add column if not exists review_status text not null default 'reviewed'
    check (review_status in ('unreviewed', 'reviewed')),
  add column if not exists schedule_shift_id uuid,
  add column if not exists anomaly_codes text[] not null default '{}',
  add column if not exists actual_break_minutes integer not null default 0
    check (actual_break_minutes >= 0),
  add column if not exists staff_calculated_at timestamptz;

update public.attendance_days
set actual_break_minutes = break_minutes
where actual_break_minutes = 0 and break_minutes > 0;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'attendance_days_schedule_shift_fkey'
      and conrelid = 'public.attendance_days'::regclass
  ) then
    alter table public.attendance_days
      add constraint attendance_days_schedule_shift_fkey
      foreign key (schedule_shift_id, user_id, employee_id)
      references public.schedule_shifts(id, user_id, employee_id) on delete restrict;
  end if;
end;
$$;

create index if not exists staff_invites_user_employee_idx
  on public.staff_invites(user_id, employee_id, created_at desc);
create index if not exists staff_invites_staff_account_idx
  on public.staff_invites(staff_account_id);
create index if not exists staff_invites_created_by_idx
  on public.staff_invites(created_by_auth_user_id);
create index if not exists schedule_shifts_user_employee_date_idx
  on public.schedule_shifts(user_id, employee_id, work_date);
create index if not exists schedule_reads_employee_idx
  on public.employee_schedule_reads(user_id, employee_id, schedule_week_id);
create index if not exists schedule_reads_week_idx
  on public.employee_schedule_reads(schedule_week_id);
create index if not exists punch_events_employee_date_idx
  on public.punch_events(user_id, employee_id, work_date, occurred_at);
create index if not exists punch_events_staff_date_idx
  on public.punch_events(staff_account_id, work_date, occurred_at);
create index if not exists punch_events_created_by_idx
  on public.punch_events(created_by_auth_user_id);
create index if not exists correction_requests_owner_status_idx
  on public.correction_requests(user_id, status, work_date desc);
create index if not exists correction_requests_staff_idx
  on public.correction_requests(staff_account_id, created_at desc);
create index if not exists correction_requests_target_event_idx
  on public.correction_requests(target_punch_event_id)
  where target_punch_event_id is not null;
create index if not exists correction_requests_reviewer_idx
  on public.correction_requests(reviewed_by_auth_user_id)
  where reviewed_by_auth_user_id is not null;
create index if not exists punch_adjustments_employee_date_idx
  on public.punch_event_adjustments(user_id, employee_id, work_date, created_at);
create index if not exists punch_adjustments_original_event_idx
  on public.punch_event_adjustments(original_punch_event_id)
  where original_punch_event_id is not null;
create index if not exists punch_adjustments_correction_idx
  on public.punch_event_adjustments(correction_request_id)
  where correction_request_id is not null;
create unique index if not exists punch_adjustments_one_per_correction_idx
  on public.punch_event_adjustments(correction_request_id)
  where correction_request_id is not null;
create index if not exists punch_adjustments_created_by_idx
  on public.punch_event_adjustments(created_by_auth_user_id);
create index if not exists payable_adjustments_day_idx
  on public.payable_work_adjustments(attendance_day_id, created_at);
create index if not exists payable_adjustments_employee_idx
  on public.payable_work_adjustments(user_id, employee_id, created_at desc);
create index if not exists payable_adjustments_created_by_idx
  on public.payable_work_adjustments(created_by_auth_user_id);
create index if not exists attendance_days_schedule_shift_idx
  on public.attendance_days(schedule_shift_id)
  where schedule_shift_id is not null;

drop trigger if exists attendance_settings_set_updated_at on public.attendance_settings;
create trigger attendance_settings_set_updated_at
  before update on public.attendance_settings
  for each row execute function public.set_updated_at();

drop trigger if exists staff_accounts_set_updated_at on public.staff_accounts;
create trigger staff_accounts_set_updated_at
  before update on public.staff_accounts
  for each row execute function public.set_updated_at();

drop trigger if exists schedule_weeks_set_updated_at on public.schedule_weeks;
create trigger schedule_weeks_set_updated_at
  before update on public.schedule_weeks
  for each row execute function public.set_updated_at();

drop trigger if exists schedule_shifts_set_updated_at on public.schedule_shifts;
create trigger schedule_shifts_set_updated_at
  before update on public.schedule_shifts
  for each row execute function public.set_updated_at();

drop trigger if exists employee_schedule_reads_set_updated_at on public.employee_schedule_reads;
create trigger employee_schedule_reads_set_updated_at
  before update on public.employee_schedule_reads
  for each row execute function public.set_updated_at();

drop trigger if exists correction_requests_set_updated_at on public.correction_requests;
create trigger correction_requests_set_updated_at
  before update on public.correction_requests
  for each row execute function public.set_updated_at();

create or replace function public.assert_schedule_shift_in_week()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  target_week_start date;
begin
  select week_start into target_week_start
  from public.schedule_weeks
  where id = new.schedule_week_id
    and user_id = new.user_id;

  if target_week_start is null then
    raise exception 'Schedule week not found';
  end if;

  if new.work_date < target_week_start
     or new.work_date > target_week_start + 6 then
    raise exception 'Shift date must be inside the schedule week';
  end if;

  return new;
end;
$$;

drop trigger if exists schedule_shifts_in_week on public.schedule_shifts;
create trigger schedule_shifts_in_week
  before insert or update on public.schedule_shifts
  for each row execute function public.assert_schedule_shift_in_week();

create or replace function public.assert_staff_attendance_month_unlocked()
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
    select 1
    from public.payroll_periods p
    where p.user_id = target_user_id
      and p.payroll_month = date_trunc('month', target_date)::date
      and p.status = 'confirmed'
  ) then
    raise exception 'This payroll month is confirmed and locked';
  end if;

  return coalesce(new, old);
end;
$$;

create or replace function public.assert_payable_adjustment_month_unlocked()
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

drop trigger if exists punch_events_month_unlocked on public.punch_events;
create trigger punch_events_month_unlocked
  before insert or update or delete on public.punch_events
  for each row execute function public.assert_staff_attendance_month_unlocked();

drop trigger if exists correction_requests_month_unlocked on public.correction_requests;
create trigger correction_requests_month_unlocked
  before insert or update or delete on public.correction_requests
  for each row execute function public.assert_staff_attendance_month_unlocked();

drop trigger if exists punch_adjustments_month_unlocked on public.punch_event_adjustments;
create trigger punch_adjustments_month_unlocked
  before insert or update or delete on public.punch_event_adjustments
  for each row execute function public.assert_staff_attendance_month_unlocked();

drop trigger if exists payable_adjustments_month_unlocked on public.payable_work_adjustments;
create trigger payable_adjustments_month_unlocked
  before insert or update or delete on public.payable_work_adjustments
  for each row execute function public.assert_payable_adjustment_month_unlocked();

create or replace function public.publish_schedule_week(
  p_schedule_week_id uuid,
  p_expected_revision integer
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

  update public.schedule_weeks
  set status = 'superseded', updated_at = now()
  where user_id = target_week.user_id
    and week_start = target_week.week_start
    and status = 'published';

  update public.schedule_weeks
  set status = 'published', published_at = now(), updated_at = now()
  where id = target_week.id
  returning * into target_week;

  return target_week;
end;
$$;

create or replace function private.record_staff_punch(
  p_staff_auth_user_id uuid,
  p_event_type text,
  p_request_id uuid,
  p_source_ip inet
)
returns public.punch_events
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_account public.staff_accounts%rowtype;
  existing_event public.punch_events%rowtype;
  latest_event_type text;
  target_work_date date;
  saved_event public.punch_events%rowtype;
begin
  if p_event_type not in ('clock_in', 'break_start', 'break_end', 'clock_out') then
    raise exception 'Invalid punch event type';
  end if;

  select * into target_account
  from public.staff_accounts
  where auth_user_id = p_staff_auth_user_id
    and is_active
  for update;

  if not found then
    raise exception 'Active staff account not found';
  end if;

  select * into existing_event
  from public.punch_events
  where user_id = target_account.user_id
    and staff_account_id = target_account.id
    and request_id = p_request_id;

  if found then
    return existing_event;
  end if;

  if not exists (
    select 1
    from public.attendance_settings s
    where s.user_id = target_account.user_id
      and s.allowed_public_ip is not null
      and s.allowed_public_ip = p_source_ip
  ) then
    raise exception 'Store network does not match';
  end if;

  target_work_date := (now() at time zone 'Asia/Tokyo')::date;

  if exists (
    select 1
    from public.payroll_periods p
    where p.user_id = target_account.user_id
      and p.payroll_month = date_trunc('month', target_work_date)::date
      and p.status = 'confirmed'
  ) then
    raise exception 'This payroll month is confirmed and locked';
  end if;

  select event_type into latest_event_type
  from public.punch_events
  where user_id = target_account.user_id
    and staff_account_id = target_account.id
    and work_date = target_work_date
  order by occurred_at desc, created_at desc
  limit 1;

  if
    (latest_event_type is null and p_event_type <> 'clock_in')
    or (latest_event_type in ('clock_in', 'break_end') and p_event_type not in ('break_start', 'clock_out'))
    or (latest_event_type = 'break_start' and p_event_type not in ('break_end', 'clock_out'))
    or (latest_event_type = 'clock_out')
  then
    raise exception 'Invalid punch sequence';
  end if;

  insert into public.punch_events (
    user_id,
    employee_id,
    staff_account_id,
    work_date,
    event_type,
    occurred_at,
    source_ip,
    request_id,
    created_by_auth_user_id
  ) values (
    target_account.user_id,
    target_account.employee_id,
    target_account.id,
    target_work_date,
    p_event_type,
    now(),
    p_source_ip,
    p_request_id,
    p_staff_auth_user_id
  )
  returning * into saved_event;

  return saved_event;
end;
$$;

create or replace function public.review_correction_request(
  p_request_id uuid,
  p_decision text,
  p_owner_effective_at timestamptz default null,
  p_review_note text default null
)
returns public.correction_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_request public.correction_requests%rowtype;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required';
  end if;

  if p_decision not in ('approved', 'rejected') then
    raise exception 'Invalid correction decision';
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

    insert into public.punch_event_adjustments (
      user_id,
      employee_id,
      work_date,
      original_punch_event_id,
      correction_request_id,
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
      target_request.requested_event_type,
      p_owner_effective_at,
      'correction_approved',
      coalesce(nullif(btrim(p_review_note), ''), target_request.reason),
      (select auth.uid())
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

create or replace function public.record_staff_punch(
  p_staff_auth_user_id uuid,
  p_event_type text,
  p_request_id uuid,
  p_source_ip inet
)
returns public.punch_events
language sql
security invoker
set search_path = ''
as $$
  select private.record_staff_punch(
    p_staff_auth_user_id,
    p_event_type,
    p_request_id,
    p_source_ip
  );
$$;

alter table public.attendance_settings enable row level security;
alter table public.staff_accounts enable row level security;
alter table public.staff_invites enable row level security;
alter table public.schedule_weeks enable row level security;
alter table public.schedule_shifts enable row level security;
alter table public.employee_schedule_reads enable row level security;
alter table public.punch_events enable row level security;
alter table public.correction_requests enable row level security;
alter table public.punch_event_adjustments enable row level security;
alter table public.payable_work_adjustments enable row level security;

create policy "attendance settings owner select"
  on public.attendance_settings for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "attendance settings owner insert"
  on public.attendance_settings for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "attendance settings owner update"
  on public.attendance_settings for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "staff accounts owner select"
  on public.staff_accounts for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "staff accounts staff select"
  on public.staff_accounts for select to authenticated
  using ((select auth.uid()) = auth_user_id and is_active);
create policy "staff accounts owner insert"
  on public.staff_accounts for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "staff accounts owner update"
  on public.staff_accounts for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "employees staff self select"
  on public.employees for select to authenticated
  using (
    exists (
      select 1
      from public.staff_accounts sa
      where sa.user_id = employees.user_id
        and sa.employee_id = employees.id
        and sa.auth_user_id = (select auth.uid())
        and sa.is_active
    )
  );

create policy "staff invites owner select"
  on public.staff_invites for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "staff invites owner insert"
  on public.staff_invites for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (select auth.uid()) = created_by_auth_user_id
  );
create policy "staff invites owner update"
  on public.staff_invites for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "staff invites owner delete"
  on public.staff_invites for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "schedule weeks owner select"
  on public.schedule_weeks for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "schedule weeks staff published select"
  on public.schedule_weeks for select to authenticated
  using (
    status = 'published'
    and week_start = date_trunc('week', now() at time zone 'Asia/Tokyo')::date
    and exists (
      select 1
      from public.staff_accounts sa
      where sa.user_id = schedule_weeks.user_id
        and sa.auth_user_id = (select auth.uid())
        and sa.is_active
    )
  );
create policy "schedule weeks owner insert"
  on public.schedule_weeks for insert to authenticated
  with check ((select auth.uid()) = user_id and status = 'draft');
create policy "schedule weeks owner update draft"
  on public.schedule_weeks for update to authenticated
  using ((select auth.uid()) = user_id and status = 'draft')
  with check ((select auth.uid()) = user_id and status = 'draft');
create policy "schedule weeks owner delete draft"
  on public.schedule_weeks for delete to authenticated
  using ((select auth.uid()) = user_id and status = 'draft');

create policy "schedule shifts owner select"
  on public.schedule_shifts for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "schedule shifts staff published select"
  on public.schedule_shifts for select to authenticated
  using (
    exists (
      select 1
      from public.staff_accounts sa
      join public.schedule_weeks sw
        on sw.id = schedule_shifts.schedule_week_id
       and sw.user_id = schedule_shifts.user_id
      where sa.user_id = schedule_shifts.user_id
        and sa.employee_id = schedule_shifts.employee_id
        and sa.auth_user_id = (select auth.uid())
        and sa.is_active
        and sw.status = 'published'
        and sw.week_start = date_trunc('week', now() at time zone 'Asia/Tokyo')::date
    )
  );
create policy "schedule shifts owner insert draft"
  on public.schedule_shifts for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.schedule_weeks sw
      where sw.id = schedule_shifts.schedule_week_id
        and sw.user_id = schedule_shifts.user_id
        and sw.status = 'draft'
    )
  );
create policy "schedule shifts owner update draft"
  on public.schedule_shifts for update to authenticated
  using (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.schedule_weeks sw
      where sw.id = schedule_shifts.schedule_week_id
        and sw.user_id = schedule_shifts.user_id
        and sw.status = 'draft'
    )
  )
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.schedule_weeks sw
      where sw.id = schedule_shifts.schedule_week_id
        and sw.user_id = schedule_shifts.user_id
        and sw.status = 'draft'
    )
  );
create policy "schedule shifts owner delete draft"
  on public.schedule_shifts for delete to authenticated
  using (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.schedule_weeks sw
      where sw.id = schedule_shifts.schedule_week_id
        and sw.user_id = schedule_shifts.user_id
        and sw.status = 'draft'
    )
  );

create policy "schedule reads owner select"
  on public.employee_schedule_reads for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "schedule reads staff select"
  on public.employee_schedule_reads for select to authenticated
  using (
    exists (
      select 1 from public.staff_accounts sa
      join public.schedule_weeks sw
        on sw.id = employee_schedule_reads.schedule_week_id
       and sw.user_id = employee_schedule_reads.user_id
      where sa.id = employee_schedule_reads.staff_account_id
        and sa.user_id = employee_schedule_reads.user_id
        and sa.employee_id = employee_schedule_reads.employee_id
        and sa.auth_user_id = (select auth.uid())
        and sa.is_active
        and sw.status = 'published'
        and sw.week_start = date_trunc('week', now() at time zone 'Asia/Tokyo')::date
    )
  );
create policy "schedule reads staff insert"
  on public.employee_schedule_reads for insert to authenticated
  with check (
    exists (
      select 1 from public.staff_accounts sa
      join public.schedule_weeks sw
        on sw.id = employee_schedule_reads.schedule_week_id
       and sw.user_id = employee_schedule_reads.user_id
      where sa.id = employee_schedule_reads.staff_account_id
        and sa.user_id = employee_schedule_reads.user_id
        and sa.employee_id = employee_schedule_reads.employee_id
        and sa.auth_user_id = (select auth.uid())
        and sa.is_active
        and sw.status = 'published'
        and sw.week_start = date_trunc('week', now() at time zone 'Asia/Tokyo')::date
    )
  );
create policy "schedule reads staff update"
  on public.employee_schedule_reads for update to authenticated
  using (
    exists (
      select 1 from public.staff_accounts sa
      where sa.id = employee_schedule_reads.staff_account_id
        and sa.auth_user_id = (select auth.uid())
        and sa.is_active
    )
  )
  with check (
    exists (
      select 1 from public.staff_accounts sa
      join public.schedule_weeks sw
        on sw.id = employee_schedule_reads.schedule_week_id
       and sw.user_id = employee_schedule_reads.user_id
      where sa.id = employee_schedule_reads.staff_account_id
        and sa.user_id = employee_schedule_reads.user_id
        and sa.employee_id = employee_schedule_reads.employee_id
        and sa.auth_user_id = (select auth.uid())
        and sa.is_active
        and sw.status = 'published'
        and sw.week_start = date_trunc('week', now() at time zone 'Asia/Tokyo')::date
    )
  );

create policy "punch events owner select"
  on public.punch_events for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "punch events staff select"
  on public.punch_events for select to authenticated
  using (
    exists (
      select 1 from public.staff_accounts sa
      where sa.id = punch_events.staff_account_id
        and sa.user_id = punch_events.user_id
        and sa.employee_id = punch_events.employee_id
        and sa.auth_user_id = (select auth.uid())
        and sa.is_active
    )
  );

create policy "correction requests owner select"
  on public.correction_requests for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "correction requests staff select"
  on public.correction_requests for select to authenticated
  using (
    exists (
      select 1 from public.staff_accounts sa
      where sa.id = correction_requests.staff_account_id
        and sa.user_id = correction_requests.user_id
        and sa.employee_id = correction_requests.employee_id
        and sa.auth_user_id = (select auth.uid())
        and sa.is_active
    )
  );
create policy "correction requests staff insert"
  on public.correction_requests for insert to authenticated
  with check (
    status = 'pending'
    and exists (
      select 1 from public.staff_accounts sa
      where sa.id = correction_requests.staff_account_id
        and sa.user_id = correction_requests.user_id
        and sa.employee_id = correction_requests.employee_id
        and sa.auth_user_id = (select auth.uid())
        and sa.is_active
    )
  );

create policy "punch adjustments owner select"
  on public.punch_event_adjustments for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "punch adjustments owner insert"
  on public.punch_event_adjustments for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (select auth.uid()) = created_by_auth_user_id
  );
create policy "punch adjustments staff select"
  on public.punch_event_adjustments for select to authenticated
  using (
    exists (
      select 1 from public.staff_accounts sa
      where sa.user_id = punch_event_adjustments.user_id
        and sa.employee_id = punch_event_adjustments.employee_id
        and sa.auth_user_id = (select auth.uid())
        and sa.is_active
    )
  );

create policy "payable adjustments owner select"
  on public.payable_work_adjustments for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "payable adjustments owner insert"
  on public.payable_work_adjustments for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (select auth.uid()) = created_by_auth_user_id
  );

revoke all on
  public.profiles,
  public.employees,
  public.attendance_records,
  public.attendance_settings,
  public.staff_accounts,
  public.staff_invites,
  public.schedule_weeks,
  public.schedule_shifts,
  public.employee_schedule_reads,
  public.punch_events,
  public.correction_requests,
  public.punch_event_adjustments,
  public.payable_work_adjustments
from anon, authenticated;

grant select, insert, update, delete on
  public.profiles,
  public.employees,
  public.attendance_records
to authenticated, service_role;

grant select, insert, update on
  public.attendance_settings,
  public.staff_accounts,
  public.employee_schedule_reads
to authenticated;

grant select, insert on public.correction_requests to authenticated;

grant select, insert, update, delete on
  public.staff_invites,
  public.schedule_weeks,
  public.schedule_shifts
to authenticated;

grant select on public.punch_events to authenticated;
grant select, insert on
  public.punch_event_adjustments,
  public.payable_work_adjustments
to authenticated;

grant select, insert, update, delete on
  public.attendance_settings,
  public.staff_accounts,
  public.staff_invites,
  public.schedule_weeks,
  public.schedule_shifts,
  public.employee_schedule_reads,
  public.correction_requests,
  public.punch_event_adjustments,
  public.payable_work_adjustments
to service_role;
grant select, insert on public.punch_events to service_role;

revoke all on function public.publish_schedule_week(uuid, integer)
  from public, anon;
grant execute on function public.publish_schedule_week(uuid, integer)
  to authenticated, service_role;

revoke all on function public.review_correction_request(uuid, text, timestamptz, text)
  from public, anon;
grant execute on function public.review_correction_request(uuid, text, timestamptz, text)
  to authenticated;

revoke all on function private.record_staff_punch(uuid, text, uuid, inet)
  from public, anon, authenticated;
grant execute on function private.record_staff_punch(uuid, text, uuid, inet)
  to service_role;

revoke all on function public.record_staff_punch(uuid, text, uuid, inet)
  from public, anon, authenticated;
grant execute on function public.record_staff_punch(uuid, text, uuid, inet)
  to service_role;
