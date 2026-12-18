-- Setting: automatically pop out the mini timer when switching tabs (Chrome automatic picture-in-picture)
alter table public.settings add column if not exists auto_pip boolean not null default true;
