begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(7);

insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'correction-owner@example.test'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'correction-staff@example.test');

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
  'correction@internal.invalid',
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
    '2026-07-21', 'clock_in', '2026-07-21 09:10:00+09', '203.0.113.18',
    '61000000-0000-4000-8000-000000000001',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  ),
  (
    '60000000-0000-4000-8000-000000000002',
    '11111111-1111-4111-8111-111111111111',
    '10000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000001',
    '2026-07-21', 'clock_out', '2026-07-21 18:00:00+09', '203.0.113.18',
    '61000000-0000-4000-8000-000000000002',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  );

insert into public.correction_requests (
  id, user_id, employee_id, staff_account_id, target_punch_event_id,
  work_date, requested_event_type, requested_at, reason
) values
  (
    '70000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    '10000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000001',
    '2026-07-21', 'clock_in', '2026-07-21 09:00:00+09', '按晚了'
  ),
  (
    '70000000-0000-4000-8000-000000000002',
    '11111111-1111-4111-8111-111111111111',
    '10000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000001',
    null,
    '2026-07-22', 'clock_out', '2026-07-22 18:00:00+09', '忘记下班打卡'
  );

select ok(
  not has_function_privilege(
    'authenticated',
    'public.review_correction_request(uuid, text, timestamptz, text)',
    'execute'
  ),
  'The legacy non-recalculating review function cannot be called'
);

select ok(
  has_function_privilege(
    'authenticated',
    'public.review_correction_request_and_apply_snapshot(uuid, text, timestamptz, text, uuid, text, text[], integer, integer, jsonb)',
    'execute'
  ),
  'Authenticated owners can call the atomic review function'
);

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';

select lives_ok(
  $$
    select public.review_correction_request_and_apply_snapshot(
      '70000000-0000-4000-8000-000000000001',
      'approved',
      '2026-07-21 09:00:00+09',
      '采用纸卡时间',
      null,
      'ready',
      '{}'::text[],
      0,
      540,
      '[{"clock_in":"2026-07-21T09:00:00+09:00","clock_out":"2026-07-21T18:00:00+09:00"}]'::jsonb
    )
  $$,
  'Approval, audit adjustment, attendance and segments commit together'
);

reset role;

select results_eq(
  $$select occurred_at from public.punch_events where id = '60000000-0000-4000-8000-000000000001'$$,
  $$values ('2026-07-21 09:10:00+09'::timestamptz)$$,
  'The immutable raw punch keeps its original time'
);

select results_eq(
  $$
    select effective_at, source, created_by_auth_user_id
    from public.punch_event_adjustments
    where correction_request_id = '70000000-0000-4000-8000-000000000001'
  $$,
  $$values (
    '2026-07-21 09:00:00+09'::timestamptz,
    'correction_approved'::text,
    '11111111-1111-4111-8111-111111111111'::uuid
  )$$,
  'The effective correction records time, source and reviewer'
);

select results_eq(
  $$
    select actual_work_minutes, payable_work_minutes, attendance_source, calculation_status
    from public.attendance_days
    where work_date = '2026-07-21'
  $$,
  $$values (540, 540, 'mixed'::text, 'ready'::text)$$,
  'Approved time immediately rebuilds the effective attendance snapshot'
);

insert into public.payroll_periods (
  user_id, payroll_month, status, confirmed_at
) values (
  '11111111-1111-4111-8111-111111111111', '2026-07-01', 'confirmed', now()
);

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';

select throws_ok(
  $$
    select public.review_correction_request_and_apply_snapshot(
      '70000000-0000-4000-8000-000000000002',
      'rejected', null, '无法确认', null, null, null, null, null, null
    )
  $$,
  'P0001',
  'This payroll month is confirmed and locked',
  'A confirmed payroll month rejects correction review'
);

select * from finish();
rollback;
