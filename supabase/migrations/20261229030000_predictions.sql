-- Match predictions by website visitors. Only ADDS one table and two functions;
-- nothing you already have is changed or deleted. Run once.
begin;

create table public.predictions (
  fixture_id  uuid not null references public.fixtures (id) on delete cascade,
  voter       uuid not null,  -- random id kept in the visitor's browser; no names, no IP
  choice      text not null check (choice in ('home', 'draw', 'away')),
  created_at  timestamptz not null default now(),
  primary key (fixture_id, voter)
);
-- No direct access: visitors can only use the two functions below.
revoke all on public.predictions from anon, authenticated;
grant all on public.predictions to service_role;
alter table public.predictions enable row level security;

create function public.cast_prediction(p_fixture uuid, p_voter uuid, p_choice text)
returns void language plpgsql security definer set search_path = '' as
$$
begin
  if not exists (select 1 from public.fixtures
                 where id = p_fixture and status = 'scheduled' and kickoff > now()) then
    raise exception 'Predictions are closed for this match.';
  end if;
  insert into public.predictions (fixture_id, voter, choice)
  values (p_fixture, p_voter, p_choice)
  on conflict (fixture_id, voter) do update set choice = excluded.choice;
end
$$;

-- Totals only; never who voted what.
create function public.prediction_counts(p_fixtures uuid[])
returns table (fixture_id uuid, home bigint, draw bigint, away bigint)
language sql stable security definer set search_path = '' as
$$
  select p.fixture_id,
         count(*) filter (where p.choice = 'home'),
         count(*) filter (where p.choice = 'draw'),
         count(*) filter (where p.choice = 'away')
    from public.predictions p
   where p.fixture_id = any (p_fixtures)
   group by p.fixture_id;
$$;

revoke all on function public.cast_prediction(uuid, uuid, text) from public;
revoke all on function public.prediction_counts(uuid[]) from public;
grant execute on function public.cast_prediction(uuid, uuid, text) to anon, authenticated;
grant execute on function public.prediction_counts(uuid[]) to anon, authenticated;

commit;
