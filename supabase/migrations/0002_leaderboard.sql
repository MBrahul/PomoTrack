-- Leaderboard: opt-out flag + aggregated ranking RPC
alter table public.profiles
  add column if not exists show_on_leaderboard boolean not null default true;

-- Returns the top N users for the period, plus the caller's own row if they are outside the top N.
-- security definer so it can aggregate across users; it only exposes name, avatar and totals.
create or replace function public.leaderboard(p_period text default 'week', p_limit int default 50)
returns table (rank bigint, user_id uuid, name text, avatar_url text, focus_sec bigint, pomos bigint, is_me boolean)
language sql stable security definer set search_path = public as $$
  with bounds as (
    select date_trunc(case when p_period in ('week','month','year') then p_period else 'week' end, now()) as since
  ),
  totals as (
    select s.user_id, sum(s.actual_sec)::bigint as focus_sec, count(*) filter (where s.completed)::bigint as pomos
    from sessions s, bounds b
    where s.type = 'focus' and s.started_at >= b.since
    group by s.user_id
  ),
  ranked as (
    select rank() over (order by t.focus_sec desc) as rank,
           p.id as user_id,
           coalesce(nullif(p.name, ''), 'Anonymous') as name,
           p.avatar_url, t.focus_sec, t.pomos,
           p.id = auth.uid() as is_me
    from totals t join profiles p on p.id = t.user_id
    where p.show_on_leaderboard or p.id = auth.uid()
  )
  select * from ranked
  where auth.uid() is not null and (rank <= least(greatest(p_limit, 1), 100) or is_me)
  order by rank, name;
$$;

revoke all on function public.leaderboard(text, int) from public, anon;
grant execute on function public.leaderboard(text, int) to authenticated;
