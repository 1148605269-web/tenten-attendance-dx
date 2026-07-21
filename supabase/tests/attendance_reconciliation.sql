begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(7);

insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'reconcile-owner@example.test'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'reconcile-staff@example.test');

insert into public.employees (id, user_id, employee_id, name, is_active) values (
  '10000000-0000-4000-8000-000000000001',
  '11111111-1111-4111-8111-111111111111',
  'E001',
  'Staff One',
  true
);

insert into public.staff_accounts (
  id, user_id, employee_id, auth_user_id, login_alias, activated_at
) values (
  '30000000-0000-4000-8000-000000000001',
  '11111111-1111-4111-8111-111111111111',
  '10000000-0000-4000-8000-000000000001',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'reconcile@internal.invalid',
  now()
);

insert into public.schedule_weeks (
  id, user_id, week_start, revision, status, published_at
) values (
  '40000000-0000-4000-8000-000000000001',
  '11111111-1111-4111-8111-111111111111',
  '2026-07-20',
  1,
  'published',
  now()
);

insert into public.schedule_shifts (
  id, user_id, schedule_week_id, employee_id, work_date,
  planned_start, planned_end, planned_break_minutes, is_day_off
) values
  (
    '50000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    '40000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    '2026-07-21',
    '09:00',
    '18:00',
    60,
    false
  ),
  (
    '50000000-0000-4000-8000-000000000002',
    '11111111-1111-4111-8111-111111111111',
    '40000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    '2026-07-22',
    '09:00',
    '18:00',
    60,
    false
  );

select ok(
  not has_function_privilege(
    'authenticated',
    'public.apply_attendance_reconciliation_batch(jsonb)',
    'execute'
  ),
  'Browser-authenticated users cannot apply reconciliation batches'
);

select ok(
  has_function_privilege(
    'service_role',
    'public.apply_attendance_reconciliation_batch(jsonb)',
    'execute'
  ),
  'The server service role can apply reconciliation batches'
);

set local role service_role;

select lives_ok(
  $$
    select public.apply_attendance_reconciliation_batch(
      '[{
        "kind": "missing",
        "staff_auth_user_id": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        "work_date": "2026-07-21",
        "schedule_shift_id": "50000000-0000-4000-8000-000000000001",
        "anomaly_codes": ["missing_clock_in", "scheduled_no_attendance"]
      }]'::jsonb
    )
  $$,
  'A scheduled day without punches is saved for owner review'
);

reset role;

select results_eq(
  $$
    select day_status, calculation_status, review_status, actual_work_minutes
    from public.attendance_days
    where work_date = '2026-07-21'
  $$,
  $$values ('absent'::text, 'needs_review'::text, 'unreviewed'::text, 0)$$,
  'Missing attendance is visibly marked as absent and unreviewed'
);

select results_eq(
  $$select count(*) from public.attendance_segments$$,
  array[0::bigint],
  'Missing attendance has no calculated work segments'
);

set local role service_role;

select throws_ok(
  $$
    select public.apply_attendance_reconciliation_batch(
      '[
        {
          "kind": "missing",
          "staff_auth_user_id": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          "work_date": "2026-07-22",
          "schedule_shift_id": "50000000-0000-4000-8000-000000000002",
          "anomaly_codes": ["missing_clock_in"]
        },
        {"kind": "invalid"}
      ]'::jsonb
    )
  $$,
  'P0001',
  'Invalid reconciliation entry kind',
  'An invalid entry rejects the whole batch'
);

reset role;

select results_eq(
  $$select count(*) from public.attendance_days where work_date = '2026-07-22'$$,
  array[0::bigint],
  'A rejected batch leaves no partial attendance write'
);

select * from finish();
rollback;
