-- Realtime broadcasts are only hints. A failure to write realtime.messages
-- (e.g. "no partition of relation messages found for row" when Realtime's daily
-- partition is missing) must never roll back the order or admin write that fired it.

create or replace function public.broadcast_order_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(current_setting('makalipie.skip_order_event', true), '') = 'on' then
    return null;
  end if;
  begin
    insert into realtime.messages (payload, event, topic, private, extension)
    values (
      jsonb_build_object(
        'orderId', new.id,
        'changeType', case when tg_op = 'INSERT' then 'created' else 'updated' end
      ),
      'order',
      'orders',
      true,
      'broadcast'
    );
  exception when others then
    raise warning 'broadcast_order_change skipped: % (%)', sqlerrm, sqlstate;
  end;
  return null;
end;
$$;

create or replace function public.broadcast_admin_data_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    insert into realtime.messages (payload, event, topic, private, extension)
    values (jsonb_build_object('resource', tg_argv[0]), 'change', 'admin-data', true, 'broadcast');
  exception when others then
    raise warning 'broadcast_admin_data_change skipped: % (%)', sqlerrm, sqlstate;
  end;
  return null;
end;
$$;

revoke all on function public.broadcast_order_change() from public, anon, authenticated, service_role;
revoke all on function public.broadcast_admin_data_change() from public, anon, authenticated, service_role;
