-- Pictionary des fêtes : compteur d'utilisation des mots, partagé entre tous les appareils.
-- À coller une fois dans Supabase (projet adrienvada) : SQL Editor → New query → Run.
-- Sans danger à relancer : tout est « if not exists » / « or replace ».

create table if not exists public.pict_mots (
  mot  text primary key,                  -- le mot, en français
  n    integer not null default 0,        -- nombre de fois qu'il a été tiré
  maj  timestamptz not null default now() -- dernière fois
);

alter table public.pict_mots enable row level security;

-- Lecture pour le jeu (clé publique) ; aucune écriture directe : seulement par les deux fonctions ci-dessous.
drop policy if exists "pict_mots lecture" on public.pict_mots;
create policy "pict_mots lecture" on public.pict_mots for select to anon, authenticated using (true);

-- Un mot vient d'être tiré : +1
create or replace function public.pict_mot_tire(m text)
returns void language sql security definer set search_path = public as $$
  insert into pict_mots (mot, n) values (left(trim(m), 80), 1)
  on conflict (mot) do update set n = pict_mots.n + 1, maj = now();
$$;

-- Un appareil envoie les compteurs qu'il a gardés hors ligne ({"mot": n, ...}) : on garde le plus grand
create or replace function public.pict_mots_fusion(d jsonb)
returns void language sql security definer set search_path = public as $$
  insert into pict_mots (mot, n)
  select left(trim(key), 80), least(greatest(value::int, 0), 10000)
  from (select * from jsonb_each_text(d) limit 2000) e
  where trim(key) <> '' and value ~ '^[0-9]+$'
  on conflict (mot) do update set n = greatest(pict_mots.n, excluded.n), maj = now();
$$;

revoke all on function public.pict_mot_tire(text) from public;
revoke all on function public.pict_mots_fusion(jsonb) from public;
grant execute on function public.pict_mot_tire(text) to anon, authenticated;
grant execute on function public.pict_mots_fusion(jsonb) to anon, authenticated;
