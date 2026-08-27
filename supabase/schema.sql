-- Dyżurnik — wklej to w SQL Editor w Supabase (https://supabase.com/dashboard)
-- Potem w apce, w Ustawieniach, wklej Project URL i anon key.

create table if not exists public.ward_state (
  share_code text primary key,
  name text not null,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.ward_state enable row level security;

drop policy if exists "ward_state_read" on public.ward_state;
drop policy if exists "ward_state_write" on public.ward_state;
drop policy if exists "ward_state_update" on public.ward_state;

create policy "ward_state_read"
  on public.ward_state
  for select
  to anon, authenticated
  using (true);

create policy "ward_state_write"
  on public.ward_state
  for insert
  to anon, authenticated
  with check (true);

create policy "ward_state_update"
  on public.ward_state
  for update
  to anon, authenticated
  using (true)
  with check (true);

-- Realtime: Table Editor → ward_state → Replication, albo:
alter table public.ward_state replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'ward_state'
  ) then
    execute 'alter publication supabase_realtime add table public.ward_state';
  end if;
end $$;
