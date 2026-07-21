begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(6);

insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'snapshot-owner@example.test'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'snapshot-staff@example.test');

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
  'snapshot@internal.invalid',
  now()
);

insert into public.punch_events (
  id, user_id, employee_id, staff_account_id, work_date, event_type,
  occurred_at, source_ip, request_id, created_by_auth_user_id
) values
  (
    '60000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    '10000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000001',
    '2026-07-21',
    'clock_in',
    '2026-07-21 10:00:00+09',
    '203.0.113.18',
    '61000000-0000-4000-8000-000000000001',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  ),
  (
    '60000000-0000-4000-8000-000000000002',
    '11111111-1111-4111-8111-111111111111',
    '10000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000001',
    '2026-07-21',
    'clock_out',
    '2026-07-21 18:00:00+09',
    '203.0.113.18',
    '61000000-0000-4000-8000-000000000002',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  );

select ok(
  not has_function_privilege(
    'authenticated',
    'public.apply_staff_attendance_snapshot(uuid, date, uuid, text, text[], integer, integer, jsonb)',
    'execute'
  ),
  'Browser-authenticated users cannot write calculated snapshots'
);

select ok(
  has_function_privilege(
    'service_role',
    'public.apply_staff_attendance_snapshot(uuid, date, uuid, text, text[], integer, integer, jsonb)',
    'execute'
  ),
  'Only the server service role can write a calculated snapshot'
);

set local role service_role;

select lives_ok(
  $$
    select public.apply_staff_attendance_snapshot(
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '2026-07-21',
      '60000000-0000-4000-8000-000000000002',
      'ready',
      '{}'::text[],
      0,
      480,
      '[{"clock_in":"2026-07-21T10:00:00+09:00","clock_out":"2026-07-21T18:00:00+09:00"}]'::jsonb
    )
  $$,
  'Server saves the recalculated attendance day and segments atomically'
);

reset role;

select results_eq(
  $$
    select actual_work_minutes, payable_work_minutes, calculation_status, attendance_source
    from public.attendance_days
  $$,
  $$values (480, 480, 'ready'::text, 'staff'::text)$$,
  'The staff snapshot initializes actual and payable work for owner review'
);

select results_eq(
  $$select count(*) from public.attendance_segments$$,
  array[1::bigint],
  'The staff snapshot replaces the day segment list'
);

set local role service_role;

select throws_ok(
  $$
    select public.apply_staff_attendance_snapshot(
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '2026-07-21',
      '60000000-0000-4000-8000-000000000001',
      'in_progress',
      '{}'::text[],
      0,
      null,
      '[]'::jsonb
    )
  $$,
  'P0001',
  'Punch snapshot conflict',
  'An older punch event cannot overwrite the latest snapshot'
);

select * from finish();
rollback;
