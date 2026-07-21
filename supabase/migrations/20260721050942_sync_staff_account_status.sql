create or replace function public.sync_staff_account_active_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_active is distinct from old.is_active then
    update public.staff_accounts
    set is_active = new.is_active, updated_at = now()
    where user_id = new.user_id
      and employee_id = new.id;
  end if;

  return new;
end;
$$;

drop trigger if exists employees_sync_staff_account_active on public.employees;
create trigger employees_sync_staff_account_active
  after update of is_active on public.employees
  for each row execute function public.sync_staff_account_active_status();

create or replace function public.record_staff_login_failure(
  p_staff_account_id uuid
)
returns public.staff_accounts
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_account public.staff_accounts%rowtype;
  next_attempts integer;
begin
  select * into target_account
  from public.staff_accounts
  where id = p_staff_account_id
  for update;

  if not found then
    raise exception 'Staff account not found';
  end if;

  if target_account.locked_until is not null
     and target_account.locked_until <= now() then
    next_attempts := 1;
  else
    next_attempts := target_account.failed_login_attempts + 1;
  end if;

  update public.staff_accounts
  set
    failed_login_attempts = next_attempts,
    locked_until = case
      when next_attempts >= 5 then now() + interval '15 minutes'
      else null
    end,
    updated_at = now()
  where id = target_account.id
  returning * into target_account;

  return target_account;
end;
$$;

create or replace function public.clear_staff_login_failures(
  p_staff_account_id uuid,
  p_auth_user_id uuid
)
returns public.staff_accounts
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_account public.staff_accounts%rowtype;
begin
  update public.staff_accounts
  set failed_login_attempts = 0, locked_until = null, updated_at = now()
  where id = p_staff_account_id
    and auth_user_id = p_auth_user_id
  returning * into target_account;

  if not found then
    raise exception 'Staff account not found';
  end if;

  return target_account;
end;
$$;

revoke all on function public.record_staff_login_failure(uuid)
  from public, anon, authenticated;
grant execute on function public.record_staff_login_failure(uuid)
  to service_role;

revoke all on function public.clear_staff_login_failures(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.clear_staff_login_failures(uuid, uuid)
  to service_role;
