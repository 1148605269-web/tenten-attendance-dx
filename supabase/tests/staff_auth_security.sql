begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(7);

insert into auth.users (id, email) values
  ('91111111-1111-4111-8111-111111111111', 'auth-owner@example.test'),
  ('9aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'auth-staff@example.test');

insert into public.employees (
  id,
  user_id,
  employee_id,
  name,
  is_active
) values (
  '91000000-0000-4000-8000-000000000001',
  '91111111-1111-4111-8111-111111111111',
  'E901',
  'Auth Test Staff',
  true
);

insert into public.staff_accounts (
  id,
  user_id,
  employee_id,
  auth_user_id,
  login_alias,
  activated_at
) values (
  '93000000-0000-4000-8000-000000000001',
  '91111111-1111-4111-8111-111111111111',
  '91000000-0000-4000-8000-000000000001',
  '9aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'auth-test@internal.invalid',
  now()
);

set local role authenticated;
set local request.jwt.claim.sub = '91111111-1111-4111-8111-111111111111';

update public.employees
set is_active = false
where id = '91000000-0000-4000-8000-000000000001';

select results_eq(
  $$
    select is_active
    from public.staff_accounts
    where id = '93000000-0000-4000-8000-000000000001'
  $$,
  array[false],
  'Disabling an employee also disables their staff portal account'
);

update public.employees
set is_active = true
where id = '91000000-0000-4000-8000-000000000001';

select results_eq(
  $$
    select is_active
    from public.staff_accounts
    where id = '93000000-0000-4000-8000-000000000001'
  $$,
  array[true],
  'Re-enabling an employee also re-enables their staff portal account'
);

select is(
  has_function_privilege(
    'service_role',
    'public.record_staff_login_failure(uuid)',
    'EXECUTE'
  ),
  true,
  'The service role can record PIN login failures atomically'
);

select is(
  has_function_privilege(
    'authenticated',
    'public.record_staff_login_failure(uuid)',
    'EXECUTE'
  ),
  false,
  'Authenticated browsers cannot manipulate login failure counters'
);

reset role;
set local role service_role;

select lives_ok(
  $$
    select public.record_staff_login_failure(
      '93000000-0000-4000-8000-000000000001'
    );
    select public.record_staff_login_failure(
      '93000000-0000-4000-8000-000000000001'
    );
    select public.record_staff_login_failure(
      '93000000-0000-4000-8000-000000000001'
    );
    select public.record_staff_login_failure(
      '93000000-0000-4000-8000-000000000001'
    );
    select public.record_staff_login_failure(
      '93000000-0000-4000-8000-000000000001'
    );
  $$,
  'Five login failures are serialized safely'
);

select results_eq(
  $$
    select failed_login_attempts = 5 and locked_until > now()
    from public.staff_accounts
    where id = '93000000-0000-4000-8000-000000000001'
  $$,
  array[true],
  'The fifth failure locks the account for a future interval'
);

select public.clear_staff_login_failures(
  '93000000-0000-4000-8000-000000000001',
  '9aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
);

select results_eq(
  $$
    select failed_login_attempts = 0 and locked_until is null
    from public.staff_accounts
    where id = '93000000-0000-4000-8000-000000000001'
  $$,
  array[true],
  'A successful login clears the failure counter and lock'
);

select * from finish();
rollback;
