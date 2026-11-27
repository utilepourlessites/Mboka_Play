-- ============================================================================
-- MBOKA PLAY — Schéma PostgreSQL + Row Level Security (RLS) pour Supabase
-- Copiez et exécutez ce script dans Supabase -> SQL Editor -> New Query
-- ============================================================================

-- 1. Profils joueurs (liés à Supabase Auth)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  pseudo text not null check (char_length(pseudo) between 2 and 24),
  city text default 'Brazzaville',
  hair_style text default 'afro',
  outfit text default 'school',
  jersey_color text default '#1d64d8',
  barefoot boolean default true,
  support_foot text default 'right',
  xp integer default 0,
  level integer default 1,
  mission_stage integer default 1 check (mission_stage between 1 and 30),
  mission_trophies integer default 0,
  games_played integer default 0,
  wins integer default 0,
  losses integer default 0,
  best_score integer default 0,
  total_marks integer default 0,
  best_streak integer default 0,
  achievements jsonb default '[]'::jsonb,
  updated_at timestamptz default now()
);

alter table public.profiles enable row level security;

create policy "Lecture publique des pseudos et scores"
  on public.profiles for select
  using (true);

create policy "Création de son propre profil"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Mise à jour de son propre profil"
  on public.profiles for update
  using (auth.uid() = id);

-- 2. Historique des parties
create table if not exists public.match_history (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  variant text not null,
  board_type text not null,
  opponent_name text default 'Solo',
  score integer default 0,
  marks integer default 0,
  won boolean default false,
  elapsed_sec integer default 0,
  created_at timestamptz default now()
);

alter table public.match_history enable row level security;

create policy "Lecture de son historique"
  on public.match_history for select
  using (auth.uid() = user_id);

create policy "Ajout dans son historique"
  on public.match_history for insert
  with check (auth.uid() = user_id);

-- 3. Parcours personnalisés (Éditeur)
create table if not exists public.custom_boards (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 32),
  mechanic text not null check (mechanic in ('roundtrip', 'push')),
  cells jsonb not null,
  is_public boolean default true,
  created_at timestamptz default now()
);

alter table public.custom_boards enable row level security;

create policy "Lecture des parcours publics ou personnels"
  on public.custom_boards for select
  using (is_public = true or auth.uid() = owner_id);

create policy "Gestion de ses propres parcours"
  on public.custom_boards for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

-- 4. Salles multijoueurs en ligne (temps réel)
create table if not exists public.rooms (
  code text primary key,
  host_id uuid not null references public.profiles(id) on delete cascade,
  guest_id uuid references public.profiles(id) on delete set null,
  variant text not null default 'classic',
  board_type text not null default 'B',
  status text not null default 'waiting' check (status in ('waiting', 'playing', 'finished')),
  state jsonb default '{}'::jsonb,
  updated_at timestamptz default now()
);

alter table public.rooms enable row level security;

create policy "Lecture des salles ouvertes ou participées"
  on public.rooms for select
  using (status = 'waiting' or auth.uid() = host_id or auth.uid() = guest_id);

create policy "Création d'une salle par l'hôte"
  on public.rooms for insert
  with check (auth.uid() = host_id);

create policy "Mise à jour par les participants"
  on public.rooms for update
  using (auth.uid() = host_id or auth.uid() = guest_id or (status = 'waiting' and guest_id is null));

-- 5. Compétitions (Coupes 4x4 -> Finale)
create table if not exists public.competitions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  variant text not null default 'classic',
  status text not null default 'open' check (status in ('open', 'active', 'finished')),
  bracket jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);

alter table public.competitions enable row level security;

create policy "Lecture publique des compétitions"
  on public.competitions for select
  using (true);
