-- Territorial Quest — personaggio scelto da chi gioca (cappello, oggetto, colore), visibile ai compagni sulla mappa.
alter table public.profiles add column if not exists avatar text;
alter table public.profiles drop constraint if exists profiles_avatar_check;
alter table public.profiles add constraint profiles_avatar_check check (avatar is null or avatar ~ '^[a-z]+\.[a-z]+\.[0-9]$');
