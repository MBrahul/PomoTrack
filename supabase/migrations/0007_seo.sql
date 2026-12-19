-- 0007: usernames of public profiles for the sitemap (no other data exposed)
create or replace function public.sitemap_profiles()
returns table (username text, updated timestamptz)
language sql stable security definer set search_path = public as $$
  select p.username, coalesce((select max(s.ended_at) from sessions s where s.user_id = p.id), p.created_at)
  from profiles p where p.public_profile
  order by 2 desc limit 5000;
$$;
grant execute on function public.sitemap_profiles() to anon, authenticated;
