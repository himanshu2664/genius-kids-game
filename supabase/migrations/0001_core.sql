-- Genius Kids core schema.
-- Children have no accounts of their own and no personal data: a generated nickname, an age band and a look.
-- Adults (parents and teachers) sign in; a device signed in as an adult, or an anonymous device that a child
-- unlocked with a class code and picture password, can act for a child. All game writes go through
-- security-definer functions that check that, so points and purchases can't be faked from the browser.

create extension if not exists pgcrypto with schema extensions;

-- ---------- Tables ----------
create table public.beta_codes (
  code text primary key,
  max_uses int not null default 20,
  uses int not null default 0,
  grants_admin boolean not null default false,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.adults (
  id uuid primary key references auth.users on delete cascade,
  role text not null check (role in ('parent', 'teacher')),
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.children (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.adults on delete cascade,
  nickname text not null check (nickname ~ '^[A-Z][a-z]+ [A-Z][a-z]+$'),
  tier text not null check (tier in ('little', 'junior', 'senior')),
  look jsonb not null default '{}',
  outfit jsonb not null default '{}',
  decor jsonb not null default '{}',
  house text not null check (house in ('comet', 'coral', 'ember', 'grove')),
  pic_hash text,
  daily_minutes int check (daily_minutes between 10 and 600),
  bedtime time,
  wake_time time,
  last_beat timestamptz,
  created_at timestamptz not null default now()
);
create index on public.children (parent_id);

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.adults on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  code text not null unique,
  today_subject text not null default 'science' check (today_subject in ('science', 'reading', 'coding')),
  created_at timestamptz not null default now()
);
create index on public.classes (teacher_id);

create table public.class_members (
  class_id uuid references public.classes on delete cascade,
  child_id uuid references public.children on delete cascade,
  primary key (class_id, child_id)
);
create index on public.class_members (child_id);

create table public.child_sessions (
  auth_uid uuid primary key,
  child_id uuid not null references public.children on delete cascade,
  expires_at timestamptz not null
);

create table public.points_ledger (
  id bigint generated always as identity primary key,
  child_id uuid not null references public.children on delete cascade,
  amount int not null,
  reason text not null,
  created_at timestamptz not null default now()
);
create index on public.points_ledger (child_id, created_at);

create table public.class_results (
  id bigint generated always as identity primary key,
  child_id uuid not null references public.children on delete cascade,
  activity text not null,
  stars int not null,
  total int not null,
  first_try int not null,
  points int not null,
  created_at timestamptz not null default now()
);
create index on public.class_results (child_id, created_at);

create table public.stars_found (
  child_id uuid references public.children on delete cascade,
  star_id text not null,
  day date not null default current_date,
  primary key (child_id, star_id, day)
);

create table public.shop_items (
  id text primary key,
  name text not null,
  kind text not null check (kind in ('hat', 'backpack', 'pet', 'decor', 'emote', 'shirt')),
  price int not null check (price >= 0),
  color text,
  sort int not null default 0,
  reward_only boolean not null default false
);

create table public.inventory (
  child_id uuid references public.children on delete cascade,
  item_id text references public.shop_items,
  acquired_at timestamptz not null default now(),
  primary key (child_id, item_id)
);

create table public.rooms (
  code text primary key,
  kind text not null check (kind in ('playdate', 'class')),
  class_id uuid references public.classes on delete cascade,
  created_by uuid references public.children on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table public.room_access (
  auth_uid uuid not null,
  room_code text not null references public.rooms on delete cascade,
  child_id uuid not null references public.children on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (auth_uid, room_code)
);
create index on public.room_access (room_code);

create table public.friends (
  child_a uuid references public.children on delete cascade,
  child_b uuid references public.children on delete cascade,
  since timestamptz not null default now(),
  primary key (child_a, child_b),
  check (child_a < child_b)
);

create table public.blocks (
  child_id uuid references public.children on delete cascade,
  blocked_id uuid references public.children on delete cascade,
  primary key (child_id, blocked_id)
);

create table public.reports (
  id bigint generated always as identity primary key,
  reporter_id uuid references public.children on delete set null,
  reported_id uuid references public.children on delete set null,
  room_code text,
  reason text not null check (reason in ('mean', 'spam', 'cheating', 'other')),
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now()
);

create table public.play_time (
  child_id uuid references public.children on delete cascade,
  day date not null default current_date,
  minutes int not null default 0,
  primary key (child_id, day)
);

-- Anonymous play statistics: no child id, only what was played and how it went.
create table public.stats_events (
  id bigint generated always as identity primary key,
  kind text not null,
  activity text,
  tier text,
  data jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table public.invites (
  code text primary key,
  from_child uuid not null references public.children on delete cascade,
  redeemed_by uuid references public.children on delete cascade,
  rewarded boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.creations (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children on delete cascade,
  name text not null check (name ~ '^[A-Za-z ]{1,40}$'),
  data jsonb not null,
  share_code text unique,
  approved boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.creations (child_id);

create table public.season_events (
  id text primary key,
  name text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  data jsonb not null default '{}'
);

create table public.race_times (
  id bigint generated always as identity primary key,
  child_id uuid not null references public.children on delete cascade,
  event_id text not null references public.season_events,
  ms int not null check (ms between 5000 and 600000),
  created_at timestamptz not null default now()
);

-- Every table is closed by default; access is through the functions below.
alter table public.beta_codes enable row level security;
alter table public.adults enable row level security;
alter table public.children enable row level security;
alter table public.classes enable row level security;
alter table public.class_members enable row level security;
alter table public.child_sessions enable row level security;
alter table public.points_ledger enable row level security;
alter table public.class_results enable row level security;
alter table public.stars_found enable row level security;
alter table public.shop_items enable row level security;
alter table public.inventory enable row level security;
alter table public.rooms enable row level security;
alter table public.room_access enable row level security;
alter table public.friends enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;
alter table public.play_time enable row level security;
alter table public.stats_events enable row level security;
alter table public.invites enable row level security;
alter table public.creations enable row level security;
alter table public.season_events enable row level security;
alter table public.race_times enable row level security;

create policy "anyone reads the shop" on public.shop_items for select using (true);
create policy "anyone reads season events" on public.season_events for select using (true);
create policy "adults read their own row" on public.adults for select to authenticated using (id = (select auth.uid()));
