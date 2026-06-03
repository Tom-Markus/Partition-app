-- ===========================================================================
-- Partiture — schéma Supabase / PostgreSQL
-- ---------------------------------------------------------------------------
-- À exécuter une fois dans le "SQL Editor" de votre projet Supabase.
-- Crée la table `songs`, ouvre l'accès public (RLS, équivalent "mode test")
-- et active la diffusion temps réel pour la mise à jour live du tableau de bord.
-- ===========================================================================

create table if not exists public.songs (
  id             uuid primary key default gen_random_uuid(),
  name           text not null default 'Nouveau morceau',
  bpm            integer not null default 120,
  time_signature text not null default '4/4',
  measures       jsonb not null default '[]'::jsonb,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- Index pour le tri du tableau de bord (morceaux récents en premier).
create index if not exists songs_updated_at_idx on public.songs (updated_at desc);

-- Active la sécurité au niveau des lignes.
alter table public.songs enable row level security;

-- ⚠️ ACCÈS PUBLIC TOTAL (lecture/écriture par la clé anon).
-- Pratique pour démarrer, mais à durcir avant toute mise en production.
drop policy if exists "Public access to songs" on public.songs;
create policy "Public access to songs"
  on public.songs
  for all
  to anon, authenticated
  using (true)
  with check (true);

-- Diffusion temps réel (optionnel : alimente l'abonnement du Dashboard).
-- Ignorez l'erreur si la table est déjà dans la publication.
do $$
begin
  alter publication supabase_realtime add table public.songs;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
