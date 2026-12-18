-- Newer Supabase projects no longer grant the API roles access to new tables automatically,
-- so grant it explicitly. Row-level security (init migration) still limits every user to their
-- own rows; there is no delete grant (deletes are soft) and nothing for `anon` (signed-out).

grant usage on schema public to authenticated;

grant select, insert, update on
  public.profiles,
  public.goals,
  public.activities,
  public.activity_points,
  public.daily_steps,
  public.water_logs,
  public.weight_logs,
  public.calorie_logs,
  public.achievements
to authenticated;
