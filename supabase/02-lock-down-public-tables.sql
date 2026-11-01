-- Run AFTER `db push`. The app reaches Postgres only through the server
-- (DATABASE_URL), which bypasses RLS. Enabling RLS with no policies means the
-- public Supabase API (publishable key) cannot read or write these tables.
do $$
declare r record;
begin
  for r in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', r.tablename);
  end loop;
end $$;
