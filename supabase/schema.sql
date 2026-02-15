create table if not exists public.brain_states (
  username text primary key,
  polls jsonb not null default '[]'::jsonb,
  entries jsonb not null default '[]'::jsonb,
  messages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create or replace function public.set_brain_states_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists brain_states_set_updated_at on public.brain_states;

create trigger brain_states_set_updated_at
before update on public.brain_states
for each row
execute function public.set_brain_states_updated_at();

alter table public.brain_states enable row level security;
