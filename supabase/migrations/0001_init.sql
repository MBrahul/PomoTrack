-- PomoTrack initial schema
create extension if not exists "pgcrypto";

-- ---------- tables ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  avatar_url text,
  timezone text not null default 'UTC',
  daily_goal int not null default 8 check (daily_goal between 1 and 50),
  created_at timestamptz not null default now()
);

create table public.settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  focus_min int not null default 25 check (focus_min between 1 and 180),
  short_min int not null default 5 check (short_min between 1 and 60),
  long_min int not null default 15 check (long_min between 1 and 90),
  long_every int not null default 4 check (long_every between 2 and 12),
  auto_start_breaks boolean not null default false,
  auto_start_focus boolean not null default false,
  sound text not null default 'bell',
  volume int not null default 70 check (volume between 0 and 100),
  theme text not null default 'dark' check (theme in ('dark','light'))
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  color text not null default '#f43f5e',
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null,
  est_pomos int not null default 1 check (est_pomos between 1 and 50),
  done_pomos int not null default 0,
  status text not null default 'todo' check (status in ('todo','done')),
  due_date date,
  created_at timestamptz not null default now()
);

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete set null,
  subject_id uuid references public.subjects(id) on delete set null,
  type text not null check (type in ('focus','short','long')),
  planned_sec int not null,
  actual_sec int not null,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  completed boolean not null default true,
  note text
);

create index sessions_user_started_idx on public.sessions (user_id, started_at desc);
create index tasks_user_idx on public.tasks (user_id, status);
create index subjects_user_idx on public.subjects (user_id);

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.subjects enable row level security;
alter table public.tasks enable row level security;
alter table public.sessions enable row level security;

create policy "own profile" on public.profiles for all
  using (id = auth.uid()) with check (id = auth.uid());
create policy "own settings" on public.settings for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own subjects" on public.subjects for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own tasks" on public.tasks for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own sessions" on public.sessions for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- new-user bootstrap (email + Google) ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url'
  );
  insert into public.settings (user_id) values (new.id);
  insert into public.subjects (user_id, name, color) values (new.id, 'General', '#f43f5e');
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- task pomodoro counter ----------
create or replace function public.bump_task_pomos()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.type = 'focus' and new.completed and new.task_id is not null then
    update public.tasks set done_pomos = done_pomos + 1
    where id = new.task_id and user_id = new.user_id;
  end if;
  return new;
end $$;

create trigger on_session_insert
  after insert on public.sessions
  for each row execute function public.bump_task_pomos();

-- ---------- stats RPCs (run as caller; RLS applies) ----------
create or replace function public.daily_focus(p_days int default 365, p_tz text default 'UTC')
returns table (day date, focus_sec bigint, pomos bigint)
language sql stable security invoker as $$
  select (started_at at time zone p_tz)::date as day,
         sum(actual_sec)::bigint,
         count(*) filter (where completed)::bigint
  from public.sessions
  where user_id = auth.uid() and type = 'focus'
    and started_at >= now() - make_interval(days => p_days)
  group by 1 order by 1;
$$;

create or replace function public.subject_focus(p_days int default 30)
returns table (subject_id uuid, name text, color text, focus_sec bigint)
language sql stable security invoker as $$
  select s.subject_id, coalesce(sub.name, 'No subject'), coalesce(sub.color, '#71717a'),
         sum(s.actual_sec)::bigint
  from public.sessions s
  left join public.subjects sub on sub.id = s.subject_id
  where s.user_id = auth.uid() and s.type = 'focus'
    and s.started_at >= now() - make_interval(days => p_days)
  group by 1, 2, 3 order by 4 desc;
$$;

create or replace function public.hourly_focus(p_days int default 30, p_tz text default 'UTC')
returns table (hour int, focus_sec bigint)
language sql stable security invoker as $$
  select extract(hour from started_at at time zone p_tz)::int, sum(actual_sec)::bigint
  from public.sessions
  where user_id = auth.uid() and type = 'focus'
    and started_at >= now() - make_interval(days => p_days)
  group by 1 order by 1;
$$;
