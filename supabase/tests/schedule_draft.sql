begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(7);

insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'schedule-owner@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'other-owner@example.test');

insert into public.employees (id, user_id, employee_id, name, is_active) values
  ('10000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'E001', 'Staff One', true),
  ('10000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'E002', 'Staff Two', true);

insert into public.schedule_weeks (
  id, user_id, week_start, revision, status
) values (
  '40000000-0000-4000-8000-000000000001',
  '11111111-1111-4111-8111-111111111111',
  '2026-07-20',
  2,
  'draft'
);

select ok(
  not has_function_privilege(
    'anon',
    'public.replace_schedule_draft(uuid, integer, jsonb)',
    'execute'
  ),
  'Anonymous users cannot replace a schedule draft'
);

select ok(
  has_function_privilege(
    'authenticated',
    'public.replace_schedule_draft(uuid, integer, jsonb)',
    'execute'
  ),
  'Authenticated owners can execute the draft replacement function'
);

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';

select lives_ok(
  $$
    select public.replace_schedule_draft(
      '40000000-0000-4000-8000-000000000001',
      2,
      '[
        {
          "employee_id": "10000000-0000-4000-8000-000000000001",
          "work_date": "2026-07-20",
          "planned_start": "10:00",
          "planned_end": "18:00",
          "planned_break_minutes": 60,
          "is_day_off": false
        },
        {
          "employee_id": "10000000-0000-4000-8000-000000000002",
          "work_date": "2026-07-20",
          "planned_start": null,
          "planned_end": null,
          "planned_break_minutes": 0,
          "is_day_off": true
        }
      ]'::jsonb
    )
  $$,
  'Owner atomically replaces the full draft'
);

select results_eq(
  $$select count(*) from public.schedule_shifts$$,
  array[2::bigint],
  'The replacement stores every submitted row'
);

select results_eq(
  $$
    select planned_start::text, planned_end::text, planned_break_minutes
    from public.schedule_shifts
    where employee_id = '10000000-0000-4000-8000-000000000001'
  $$,
  $$values ('10:00:00'::text, '18:00:00'::text, 60)$$,
  'Work time and break minutes are saved without rounding'
);

select throws_ok(
  $$select public.replace_schedule_draft(
    '40000000-0000-4000-8000-000000000001', 1, '[]'::jsonb
  )$$,
  'P0001',
  'Schedule revision conflict',
  'A stale revision cannot overwrite the draft'
);

set local request.jwt.claim.sub = '22222222-2222-4222-8222-222222222222';

select throws_ok(
  $$select public.replace_schedule_draft(
    '40000000-0000-4000-8000-000000000001', 2, '[]'::jsonb
  )$$,
  'P0001',
  'Schedule draft not found',
  'A different owner cannot replace another store draft'
);

select * from finish();
rollback;
