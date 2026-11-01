-- Allow a shipped order to be marked returned after the customer did not receive it.
-- This is additive and safe to run more than once.
insert into public.order_status_transitions (from_status, to_status)
select 'shipped', 'refunded'
where not exists (
  select 1 from public.order_status_transitions
  where from_status = 'shipped' and to_status = 'refunded'
);
