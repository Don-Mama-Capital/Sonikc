-- Recette du 01/12 : interblocage entre la suppression d'un compte et le webhook d'abonnement de Stripe.
create or replace function app.erase_account(p_keep boolean, p_renounce boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := app.current_user_id();
  h text;
  r record;
begin
  if uid is null then raise exception 'erase_account: aucun compte'; end if;
  -- Même ordre de verrous que la synchronisation d'abonnement (abonnement, puis profil) : la suppression du client
  -- Stripe déclenche un webhook pendant cette transaction ; sans ce verrou, les deux pouvaient s'interbloquer.
  perform 1 from subscriptions where user_id = uid for update;
  select lower(handle) into h from profiles where user_id = uid;
  if h is not null and h not like 'supprime\_%' then insert into retired_handles (handle) values (h) on conflict do nothing; end if;
  delete from login_codes where lower(email) = (select lower(email) from users where id = uid);
  for r in
    select c.table_name from information_schema.columns c
    join information_schema.tables tb on tb.table_schema = c.table_schema and tb.table_name = c.table_name and tb.table_type = 'BASE TABLE'
    where c.table_schema = 'public' and c.column_name = 'collaborator_id'
  loop
    execute format('delete from %I where collaborator_id = $1', r.table_name) using uid;
  end loop;
  perform app.detach_account();
  if p_renounce then
    update order_shares set retry_at = 'infinity', last_error = 'part abandonnée : compte supprimé avec renonciation'
      where user_id = uid and status in ('scheduled', 'held');
  end if;
  if not p_keep then
    delete from users where id = uid;
    return;
  end if;
  for r in
    select c.table_name from information_schema.columns c
    join information_schema.tables tb on tb.table_schema = c.table_schema and tb.table_name = c.table_name and tb.table_type = 'BASE TABLE'
    where c.table_schema = 'public' and c.column_name = 'owner_id' and c.table_name not in ('orders', 'order_shares', 'stripe_accounts')
  loop
    execute format('delete from %I where owner_id = $1', r.table_name) using uid;
  end loop;
  for r in
    select c.table_name from information_schema.columns c
    join information_schema.tables tb on tb.table_schema = c.table_schema and tb.table_name = c.table_name and tb.table_type = 'BASE TABLE'
    where c.table_schema = 'public' and c.column_name = 'user_id'
      and c.table_name not in ('orders', 'order_shares', 'stripe_accounts', 'profiles', 'users')
  loop
    execute format('delete from %I where user_id = $1', r.table_name) using uid;
  end loop;
  update profiles set handle = 'supprime_' || left(replace(uid::text, '-', ''), 10), display_name = 'Compte supprimé', bio = '',
    links = '{}'::jsonb, plan = 'free' where user_id = uid;
  update users set email = 'supprime+' || uid::text || '@sonikc.invalid', google_sub = null, deleted_at = now(),
    shares_renounced_at = case when p_renounce then now() end where id = uid;
end $$;
