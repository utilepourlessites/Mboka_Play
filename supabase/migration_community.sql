-- ============================================================================
-- MBOKA PLAY — Migration additive Communauté, Présence, Invitations & Sécurité
-- NON-DESTRUCTIF : préserve toutes les tables et données existantes.
-- Exécutez dans Supabase -> SQL Editor -> New Query
-- ============================================================================

-- 1. Colonnes communautaires et confidentialité sur public.profiles (jamais d'email public)
alter table public.profiles add column if not exists display_name text;
alter table public.profiles add column if not exists privacy jsonb default '{"publicProfile":true,"showOnlineStatus":true,"allowInvites":true,"allowFriendRequests":true,"notifications":true}'::jsonb;
alter table public.profiles add column if not exists last_seen timestamptz default now();
alter table public.profiles add column if not exists created_at timestamptz default now();

create unique index if not exists idx_profiles_pseudo_lower
  on public.profiles (lower(pseudo));

-- 2. Invitations entre joueurs en ligne
create table if not exists public.invitations (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  sender_pseudo text not null,
  receiver_pseudo text,
  game_id text not null default 'classic',
  room_code text not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'expired', 'cancelled')),
  created_at timestamptz default now(),
  expires_at timestamptz not null default (now() + interval '2 minutes'),
  check (sender_id <> receiver_id)
);

alter table public.invitations enable row level security;

drop policy if exists "Lecture de ses propres invitations" on public.invitations;
create policy "Lecture de ses propres invitations"
  on public.invitations for select
  using (auth.uid() = sender_id or auth.uid() = receiver_id);

drop policy if exists "Envoi d'invitation par l'expéditeur authentifié" on public.invitations;
create policy "Envoi d'invitation par l'expéditeur authentifié"
  on public.invitations for insert
  with check (auth.uid() = sender_id and sender_id <> receiver_id);

drop policy if exists "Mise à jour d'invitation par les participants" on public.invitations;
create policy "Mise à jour d'invitation par les participants"
  on public.invitations for update
  using (auth.uid() = sender_id or auth.uid() = receiver_id);

-- 3. Liste d'amis
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  friend_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'accepted' check (status in ('pending', 'accepted', 'blocked')),
  created_at timestamptz default now(),
  unique (user_id, friend_id),
  check (user_id <> friend_id)
);

alter table public.friendships enable row level security;

drop policy if exists "Lecture de ses amitiés" on public.friendships;
create policy "Lecture de ses amitiés"
  on public.friendships for select
  using (auth.uid() = user_id or auth.uid() = friend_id);

drop policy if exists "Gestion de ses propres amitiés" on public.friendships;
create policy "Gestion de ses propres amitiés"
  on public.friendships for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. Inscriptions aux compétitions (réutilise les mêmes comptes profiles)
create table if not exists public.competition_entries (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  points integer default 0,
  joined_at timestamptz default now(),
  unique (competition_id, user_id)
);

alter table public.competition_entries enable row level security;

drop policy if exists "Lecture publique des participants aux compétitions" on public.competition_entries;
create policy "Lecture publique des participants aux compétitions"
  on public.competition_entries for select
  using (true);

drop policy if exists "Inscription personnelle à une compétition" on public.competition_entries;
create policy "Inscription personnelle à une compétition"
  on public.competition_entries for insert
  with check (auth.uid() = user_id);
