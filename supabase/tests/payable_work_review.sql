begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(7);

insert into auth.users (id, email) values (
  '11111111-1111-4111-8111-111111111111', 'payable-owner@example.test'
);
insert into public.employees (id, user_id, employee_id, name, is_active) values (
  '10000000-0000-4000-8000-000000000001',
  '11111111-1111-4111-8111-111111111111',
  'E001', 'Staff One', true
);
insert into public.attendance_days (
  id, user_id, employee_id, work_date, day_status, actual_work_minutes,
  payable_work_minutes, attendance_source, calculation_status, review_status,
  anomaly_codes, payable_review_status
) values
  (
    '80000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    '10000000-0000-4000-8000-000000000001',
    '2026-07-21', 'worked', 488, 488, 'staff', 'ready', 'reviewed',
    '{}', 'unreviewed'
  ),
  (
    '80000000-0000-4000-8000-000000000002',
    '11111111-1111-4111-8111-111111111111',
    '10000000-0000-4000-8000-000000000001',
    '2026-07-22', 'worked', 480, 480, 'staff', 'ready', 'unreviewed',
    '{late}', 'unreviewed'
  );

select ok(
  has_function_privilege(
    'authenticated',
    'public.review_payable_work_day(uuid, integer, text)',
    'execute'
  ),
  'Authenticated owners can confirm payable work'
);

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';

select lives_ok(
  $$select public.review_payable_work_day(
    '80000000-0000-4000-8000-000000000001', 495, '老板选择向上取到15分钟'
  )$$,
  'The owner can choose 8:15 while actual 8:08 remains unchanged'
);

reset role;

select results_eq(
  $$
    select previous_minutes, new_minutes, reason
    from public.payable_work_adjustments
    where attendance_day_id = '80000000-0000-4000-8000-000000000001'
  $$,
  $$values (488, 495, '老板选择向上取到15分钟'::text)$$,
  'Every payable change keeps before, after and reason'
);

select results_eq(
  $$
    select actual_work_minutes, payable_work_minutes, manual_adjusted, payable_review_status
    from public.attendance_days
    where id = '80000000-0000-4000-8000-000000000001'
  $$,
  $$values (488, 495, true, 'reviewed'::text)$$,
  'Actual work remains immutable while payable work is confirmed'
);

update public.attendance_days
set actual_work_minutes = 500, payable_work_minutes = 500
where id = '80000000-0000-4000-8000-000000000001';

select results_eq(
  $$select payable_review_status from public.attendance_days where id = '80000000-0000-4000-8000-000000000001'$$,
  $$values ('unreviewed'::text)$$,
  'A later attendance recalculation resets payable confirmation'
);

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';

select results_eq(
  $$select public.confirm_normal_payable_work(array['80000000-0000-4000-8000-000000000001'::uuid])$$,
  $$values (1)$$,
  'Normal days can be confirmed in a batch using actual work'
);

select throws_ok(
  $$select public.review_payable_work_day(
    '80000000-0000-4000-8000-000000000002', 480, null
  )$$,
  'P0001',
  'Attendance anomalies require review',
  'An anomaly must be reviewed before payable work is confirmed'
);

select * from finish();
rollback;
