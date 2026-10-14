-- Run ONCE, right after `db push-force`, BEFORE customers use the new site.
-- Renames the old order statuses to the new ones:
--   approved -> processing, shipped -> delivering, completed -> delivered
update public.orders set status = 'processing' where status = 'approved';
update public.orders set status = 'delivering' where status = 'shipped';
update public.orders set status = 'delivered'  where status = 'completed';

-- Old orders were placed before cost tracking existed, so their cost is unknown (0).
-- Make their profit equal to the sale total so analytics are not negative or empty.
update public.orders set profit_amount = total_price - total_cost where profit_amount = 0 and total_price > 0;

-- Re-run the lock-down so the new `profiles` table is also closed to the public API.
do $$
declare r record;
begin
  for r in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', r.tablename);
  end loop;
end $$;
