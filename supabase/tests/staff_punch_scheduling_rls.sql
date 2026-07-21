begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(30);

insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'owner1@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'owner2@example.test'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'staff1@example.test'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'staff2@example.test');

insert into public.employees (id, user_id, employee_id, name, is_active) values
  ('10000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'E001', 'Staff One', true),
  ('10000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'E002', 'Staff Two', true),
  ('20000000-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'E001', 'Other Store Staff', true);

insert into public.attendance_settings (
  user_id,
  store_login_code,
  allowed_public_ip
) values
  ('11111111-1111-4111-8111-111111111111', 'store-owner-1', '203.0.113.10'),
  ('22222222-2222-4222-8222-222222222222', 'store-owner-2', '203.0.113.20');

insert into public.staff_accounts (
  id,
  user_id,
  employee_id,
  auth_user_id,
  login_alias,
  activated_at
) values
  ('30000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', '10000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'staff-1@internal.invalid', now()),
  ('30000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', '10000000-0000-4000-8000-000000000002', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'staff-2@internal.invalid', now());

insert into public.schedule_weeks (
  id,
  user_id,
  week_start,
  revision,
  status,
  published_at
) values
  (
    '40000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    date_trunc('week', now() at time zone 'Asia/Tokyo')::date,
    1,
    'published',
    now()
  ),
  (
    '40000000-0000-4000-8000-000000000002',
    '11111111-1111-4111-8111-111111111111',
    date_trunc('week', now() at time zone 'Asia/Tokyo')::date + 7,
    1,
    'draft',
    null
  ),
  (
    '40000000-0000-4000-8000-000000000003',
    '11111111-1111-4111-8111-111111111111',
    date_trunc('week', now() at time zone 'Asia/Tokyo')::date - 7,
    1,
    'published',
    now()
  );

insert into public.schedule_shifts (
  id,
  user_id,
  schedule_week_id,
  employee_id,
  work_date,
  planned_start,
  planned_end,
  planned_break_minutes
) values
  (
    '50000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    '40000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    (now() at time zone 'Asia/Tokyo')::date,
    '10:00',
    '18:00',
    60
  ),
  (
    '50000000-0000-4000-8000-000000000002',
    '11111111-1111-4111-8111-111111111111',
    '40000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000002',
    (now() at time zone 'Asia/Tokyo')::date,
    '09:00',
    '17:00',
    60
  ),
  (
    '50000000-0000-4000-8000-000000000003',
    '11111111-1111-4111-8111-111111111111',
    '40000000-0000-4000-8000-000000000003',
    '10000000-0000-4000-8000-000000000001',
    date_trunc('week', now() at time zone 'Asia/Tokyo')::date - 7,
    '10:00',
    '18:00',
    60
  );

insert into public.punch_events (
  id,
  user_id,
  employee_id,
  staff_account_id,
  work_date,
  event_type,
  occurred_at,
  source_ip,
  request_id,
  created_by_auth_user_id
) values
  (
    '60000000-0000-4000-8000-000000000001',
    '11111111-1111-4111-8111-111111111111',
    '10000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000001',
    date_trunc('week', now() at time zone 'Asia/Tokyo')::date - 1,
    'clock_in',
    ((date_trunc('week', now() at time zone 'Asia/Tokyo')::date - 1) + time '10:00') at time zone 'Asia/Tokyo',
    '203.0.113.10',
    '61000000-0000-4000-8000-000000000001',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  ),
  (
    '60000000-0000-4000-8000-000000000002',
    '11111111-1111-4111-8111-111111111111',
    '10000000-0000-4000-8000-000000000002',
    '30000000-0000-4000-8000-000000000002',
    date_trunc('week', now() at time zone 'Asia/Tokyo')::date - 1,
    'clock_in',
    ((date_trunc('week', now() at time zone 'Asia/Tokyo')::date - 1) + time '09:00') at time zone 'Asia/Tokyo',
    '203.0.113.10',
    '61000000-0000-4000-8000-000000000002',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
  );

insert into public.attendance_days (
  id,
  user_id,
  employee_id,
  work_date,
  day_status,
  actual_work_minutes,
  payable_work_minutes
) values (
  '70000000-0000-4000-8000-000000000001',
  '11111111-1111-4111-8111-111111111111',
  '10000000-0000-4000-8000-000000000001',
  date_trunc('week', now() at time zone 'Asia/Tokyo')::date - 1,
  'worked',
  480,
  480
);

insert into public.payable_work_adjustments (
  user_id,
  employee_id,
  attendance_day_id,
  previous_minutes,
  new_minutes,
  reason,
  created_by_auth_user_id
) values (
  '11111111-1111-4111-8111-111111111111',
  '10000000-0000-4000-8000-000000000001',
  '70000000-0000-4000-8000-000000000001',
  480,
  495,
  'Test adjustment',
  '11111111-1111-4111-8111-111111111111'
);

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';

select results_eq(
  'select count(*) from public.attendance_settings',
  array[1::bigint],
  'Owner sees only their own attendance settings'
);

select results_eq(
  'select count(*) from public.staff_accounts',
  array[2::bigint],
  'Owner sees staff accounts for their own store'
);

select results_eq(
  'select count(*) from public.payable_work_adjustments',
  array[1::bigint],
  'Owner sees their payable work audit records'
);

set local request.jwt.claim.sub = '22222222-2222-4222-8222-222222222222';

select results_eq(
  'select count(*) from public.attendance_settings',
  array[1::bigint],
  'A different owner cannot see the first store settings'
);

select results_eq(
  'select count(*) from public.punch_events',
  array[0::bigint],
  'A different owner cannot see another store punch events'
);

set local request.jwt.claim.sub = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

select results_eq(
  'select count(*) from public.attendance_settings',
  array[0::bigint],
  'Staff cannot read store network or tolerance settings'
);

select results_eq(
  'select count(*) from public.staff_accounts',
  array[1::bigint],
  'Staff can read only their own active staff account'
);

select results_eq(
  'select count(*) from public.employees',
  array[1::bigint],
  'Staff can read only their own employee profile'
);

select results_eq(
  $$select count(*) from public.schedule_weeks where status = 'published'$$,
  array[1::bigint],
  'Staff can read only the current published schedule week'
);

select results_eq(
  $$select count(*) from public.schedule_weeks where status = 'draft'$$,
  array[0::bigint],
  'Staff cannot read schedule drafts'
);

select results_eq(
  'select count(*) from public.schedule_shifts',
  array[1::bigint],
  'Staff can read only their own current published shift'
);

select results_eq(
  'select count(*) from public.punch_events',
  array[1::bigint],
  'Staff can read only their own punch events'
);

select results_eq(
  'select count(*) from public.payable_work_adjustments',
  array[0::bigint],
  'Staff cannot read payable work audit records'
);

select lives_ok(
  format(
    $sql$
      insert into public.correction_requests (
        user_id,
        employee_id,
        staff_account_id,
        work_date,
        requested_event_type,
        requested_at,
        reason
      ) values (
        '11111111-1111-4111-8111-111111111111',
        '10000000-0000-4000-8000-000000000001',
        '30000000-0000-4000-8000-000000000001',
        %L,
        'clock_out',
        %L,
        'Forgot to clock out'
      )
    $sql$,
    (now() at time zone 'Asia/Tokyo')::date,
    (((now() at time zone 'Asia/Tokyo')::date + time '18:00') at time zone 'Asia/Tokyo')
  ),
  'Staff can submit a correction request for themselves'
);

select lives_ok(
  format(
    $sql$
      insert into public.correction_requests (
        user_id,
        employee_id,
        staff_account_id,
        work_date,
        requested_event_type,
        requested_at,
        reason
      ) values (
        '11111111-1111-4111-8111-111111111111',
        '10000000-0000-4000-8000-000000000001',
        '30000000-0000-4000-8000-000000000001',
        %L,
        'break_end',
        %L,
        'Forgot to end break'
      )
    $sql$,
    (now() at time zone 'Asia/Tokyo')::date,
    (((now() at time zone 'Asia/Tokyo')::date + time '14:15') at time zone 'Asia/Tokyo')
  ),
  'Staff can submit a second correction request for another missing event'
);

select throws_ok(
  format(
    $sql$
      insert into public.correction_requests (
        user_id,
        employee_id,
        staff_account_id,
        work_date,
        requested_event_type,
        requested_at,
        reason
      ) values (
        '11111111-1111-4111-8111-111111111111',
        '10000000-0000-4000-8000-000000000002',
        '30000000-0000-4000-8000-000000000002',
        %L,
        'clock_out',
        %L,
        'Unauthorized request'
      )
    $sql$,
    (now() at time zone 'Asia/Tokyo')::date,
    (((now() at time zone 'Asia/Tokyo')::date + time '17:00') at time zone 'Asia/Tokyo')
  ),
  '42501',
  'new row violates row-level security policy for table "correction_requests"',
  'Staff cannot submit a correction request for another employee'
);

select lives_ok(
  $$
    insert into public.employee_schedule_reads (
      user_id,
      employee_id,
      staff_account_id,
      schedule_week_id
    ) values (
      '11111111-1111-4111-8111-111111111111',
      '10000000-0000-4000-8000-000000000001',
      '30000000-0000-4000-8000-000000000001',
      '40000000-0000-4000-8000-000000000001'
    )
  $$,
  'Staff can mark their own current published schedule as read'
);

select is(
  has_table_privilege('authenticated', 'public.punch_events', 'INSERT'),
  false,
  'Authenticated clients cannot insert raw punch events directly'
);

select is(
  has_table_privilege('authenticated', 'public.punch_events', 'UPDATE'),
  false,
  'Authenticated clients cannot update raw punch events'
);

select is(
  has_table_privilege('authenticated', 'public.correction_requests', 'UPDATE'),
  false,
  'Authenticated clients cannot bypass the correction review audit function'
);

select is(
  has_function_privilege(
    'authenticated',
    'public.record_staff_punch(uuid,text,uuid,inet)',
    'EXECUTE'
  ),
  false,
  'Authenticated clients cannot call the server-only punch function'
);

select is(
  has_function_privilege(
    'service_role',
    'public.record_staff_punch(uuid,text,uuid,inet)',
    'EXECUTE'
  ),
  true,
  'The service role can call the controlled punch function'
);

set local request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';

select lives_ok(
  $$
    select public.review_correction_request(
      (
        select id
        from public.correction_requests
        where reason = 'Forgot to clock out'
      ),
      'rejected',
      null,
      'Owner rejected the request'
    )
  $$,
  'The owner can reject a pending correction through the audit function'
);

select results_eq(
  $$
    select count(*)
    from public.correction_requests
    where reason = 'Forgot to clock out'
      and status = 'rejected'
      and reviewed_by_auth_user_id = '11111111-1111-4111-8111-111111111111'
      and reviewed_at is not null
  $$,
  array[1::bigint],
  'Correction review records the final status, reviewer, and review time'
);

select lives_ok(
  format(
    $sql$
      select public.review_correction_request(
        (
          select id
          from public.correction_requests
          where reason = 'Forgot to end break'
        ),
        'approved',
        %L,
        'Approved after checking the paper card'
      )
    $sql$,
    (((now() at time zone 'Asia/Tokyo')::date + time '14:20') at time zone 'Asia/Tokyo')
  ),
  'The owner can approve a correction with a final effective time'
);

select results_eq(
  $$
    select count(*)
    from public.correction_requests cr
    join public.punch_event_adjustments pa
      on pa.correction_request_id = cr.id
     and pa.user_id = cr.user_id
     and pa.employee_id = cr.employee_id
    where cr.reason = 'Forgot to end break'
      and cr.status = 'approved'
      and cr.owner_effective_at = pa.effective_at
      and pa.source = 'correction_approved'
  $$,
  array[1::bigint],
  'An approved correction writes exactly one linked immutable adjustment'
);

select lives_ok(
  $$select public.publish_schedule_week(
    '40000000-0000-4000-8000-000000000002',
    1
  )$$,
  'The owner can publish their draft schedule transactionally'
);

reset role;
set local role service_role;

select lives_ok(
  $$
    select public.record_staff_punch(
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      'clock_in',
      '80000000-0000-4000-8000-000000000001',
      '203.0.113.10'
    );
    select public.record_staff_punch(
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      'clock_in',
      '80000000-0000-4000-8000-000000000001',
      '203.0.113.10'
    );
  $$,
  'A retried request ID returns safely without creating a second punch'
);

select results_eq(
  $$
    select count(*)
    from public.punch_events
    where request_id = '80000000-0000-4000-8000-000000000001'
  $$,
  array[1::bigint],
  'A retried request ID is stored exactly once'
);

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';

insert into public.payroll_periods (
  user_id,
  payroll_month,
  status,
  confirmed_at
) values (
  '11111111-1111-4111-8111-111111111111',
  date_trunc('month', now() at time zone 'Asia/Tokyo')::date,
  'confirmed',
  now()
);

reset role;
set local role service_role;

select throws_ok(
  $$
    select public.record_staff_punch(
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      'break_start',
      '80000000-0000-4000-8000-000000000002',
      '203.0.113.10'
    )
  $$,
  'P0001',
  'This payroll month is confirmed and locked',
  'Confirmed payroll months reject new staff punch events'
);

select * from finish();
rollback;
