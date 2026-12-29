-- Team of the Week: position and rating for each pick. Adds ONE column with an
-- empty default. No existing rows are changed or deleted. Run once.
alter table public.team_of_week
  add column details jsonb not null default '[]'::jsonb check (jsonb_typeof(details) = 'array');
