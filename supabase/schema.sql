create extension if not exists pgcrypto;

create table if not exists public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  display_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  gm_id uuid not null references public.users (id) on delete cascade,
  title text not null,
  description text not null default '',
  system text not null default '',
  is_public boolean not null default false,
  invite_code text not null unique check (invite_code ~ '^[A-Z0-9]{6}$'),
  created_at timestamptz not null default now()
);

create table if not exists public.campaign_members (
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  role text not null default 'player' check (role = 'player'),
  created_at timestamptz not null default now(),
  primary key (campaign_id, user_id)
);

create table if not exists public.characters (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  name text not null,
  race text not null,
  class_name text not null,
  level integer not null check (level between 1 and 20),
  stats text not null default '',
  notes text not null default '' check (char_length(notes) <= 3000),
  portrait_path text check (
    portrait_path is null
    or portrait_path ~ ('^' || campaign_id::text || '/characters/[^/]+$')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_id, user_id)
);

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  number integer not null check (number > 0),
  title text not null,
  date date not null,
  chronicle text not null default '' check (char_length(chronicle) <= 10000),
  map_path text check (
    map_path is null
    or map_path ~ ('^' || campaign_id::text || '/sessions/[^/]+$')
  ),
  created_at timestamptz not null default now()
);

create index if not exists campaign_members_user_id_idx on public.campaign_members (user_id);
create index if not exists characters_campaign_id_idx on public.characters (campaign_id);
create index if not exists sessions_campaign_date_idx on public.sessions (campaign_id, date desc, number desc);

grant select on public.users, public.campaigns, public.campaign_members, public.characters, public.sessions to authenticated;
grant insert, update on public.users to authenticated;
grant insert, update, delete on public.campaigns to authenticated;
grant insert, delete on public.campaign_members to authenticated;
grant insert, update, delete on public.characters to authenticated;
grant insert, update, delete on public.sessions to authenticated;
grant select on public.campaigns to anon;

create or replace function public.is_campaign_gm(target_campaign uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.campaigns
    where id = target_campaign and gm_id = (select auth.uid())
  );
$$;

create or replace function public.is_campaign_player(target_campaign uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.campaign_members
    where campaign_id = target_campaign
      and user_id = (select auth.uid())
      and role = 'player'
  );
$$;

create or replace function public.is_campaign_member(target_campaign uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_campaign_gm(target_campaign) or public.is_campaign_player(target_campaign);
$$;

create or replace function public.sync_auth_user_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, email, display_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), split_part(coalesce(new.email, ''), '@', 1))
  )
  on conflict (id) do update
  set email = excluded.email,
      display_name = coalesce(
        nullif(new.raw_user_meta_data ->> 'display_name', ''),
        public.users.display_name,
        excluded.display_name
      ),
      updated_at = now();
  return new;
end;
$$;

create or replace function public.protect_user_profile_identity()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if tg_op = 'UPDATE' and new.id <> old.id then
    raise exception 'Profile identity cannot be changed';
  end if;
  select email into new.email from auth.users where id = new.id;
  if not found then
    raise exception 'A profile must belong to an authenticated user';
  end if;
  new.email := coalesce(new.email, '');
  return new;
end;
$$;

drop trigger if exists users_protect_identity on public.users;
create trigger users_protect_identity
before insert or update on public.users
for each row execute function public.protect_user_profile_identity();

drop trigger if exists on_auth_user_profile_changed on auth.users;
create trigger on_auth_user_profile_changed
after insert or update of email, raw_user_meta_data on auth.users
for each row execute function public.sync_auth_user_profile();

create or replace function public.keep_character_owner_immutable()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.campaign_id <> old.campaign_id or new.user_id <> old.user_id then
    raise exception 'Character ownership cannot be changed';
  end if;
  if new.portrait_path is distinct from old.portrait_path
    and old.user_id <> (select auth.uid()) then
    raise exception 'Only the character owner can change its portrait';
  end if;
  return new;
end;
$$;

drop trigger if exists characters_keep_owner_immutable on public.characters;
create trigger characters_keep_owner_immutable
before update on public.characters
for each row execute function public.keep_character_owner_immutable();

alter table public.users enable row level security;
alter table public.campaigns enable row level security;
alter table public.campaign_members enable row level security;
alter table public.characters enable row level security;
alter table public.sessions enable row level security;

drop policy if exists "Users read own or party profiles" on public.users;
create policy "Users read own or party profiles"
on public.users for select to authenticated
using (
  id = (select auth.uid())
  or exists (
    select 1 from public.characters c
    where c.user_id = users.id and public.is_campaign_member(c.campaign_id)
  )
);

drop policy if exists "Users update own profile" on public.users;
create policy "Users update own profile"
on public.users for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

drop policy if exists "Users insert own profile" on public.users;
create policy "Users insert own profile"
on public.users for insert to authenticated
with check (id = (select auth.uid()));

drop policy if exists "Campaigns visible to members and public" on public.campaigns;
create policy "Campaigns visible to members and public"
on public.campaigns for select to anon, authenticated
using (is_public or public.is_campaign_member(id));

drop policy if exists "GM creates campaigns" on public.campaigns;
create policy "GM creates campaigns"
on public.campaigns for insert to authenticated
with check (gm_id = (select auth.uid()));

drop policy if exists "GM updates campaigns" on public.campaigns;
create policy "GM updates campaigns"
on public.campaigns for update to authenticated
using (gm_id = (select auth.uid()))
with check (gm_id = (select auth.uid()));

drop policy if exists "GM deletes campaigns" on public.campaigns;
create policy "GM deletes campaigns"
on public.campaigns for delete to authenticated
using (gm_id = (select auth.uid()));

drop policy if exists "Members read campaign membership" on public.campaign_members;
create policy "Members read campaign membership"
on public.campaign_members for select to authenticated
using (public.is_campaign_member(campaign_id));

drop policy if exists "Players join campaigns" on public.campaign_members;
create policy "Players join campaigns"
on public.campaign_members for insert to authenticated
with check (
  user_id = (select auth.uid())
  and role = 'player'
  and not public.is_campaign_gm(campaign_id)
);

drop policy if exists "GM or player leaves campaign" on public.campaign_members;
create policy "GM or player leaves campaign"
on public.campaign_members for delete to authenticated
using (public.is_campaign_gm(campaign_id) or user_id = (select auth.uid()));

drop policy if exists "Members read characters" on public.characters;
create policy "Members read characters"
on public.characters for select to authenticated
using (public.is_campaign_member(campaign_id));

drop policy if exists "Players create own character" on public.characters;
create policy "Players create own character"
on public.characters for insert to authenticated
with check (
  user_id = (select auth.uid())
  and public.is_campaign_player(campaign_id)
);

drop policy if exists "GM or owner updates character text" on public.characters;
create policy "GM or owner updates character text"
on public.characters for update to authenticated
using (public.is_campaign_gm(campaign_id) or user_id = (select auth.uid()))
with check (
  public.is_campaign_gm(campaign_id)
  or (user_id = (select auth.uid()) and public.is_campaign_player(campaign_id))
);

drop policy if exists "Players delete own character" on public.characters;
create policy "Players delete own character"
on public.characters for delete to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "Members read sessions" on public.sessions;
create policy "Members read sessions"
on public.sessions for select to authenticated
using (public.is_campaign_member(campaign_id));

drop policy if exists "GM creates sessions" on public.sessions;
create policy "GM creates sessions"
on public.sessions for insert to authenticated
with check (public.is_campaign_gm(campaign_id));

drop policy if exists "GM updates sessions" on public.sessions;
create policy "GM updates sessions"
on public.sessions for update to authenticated
using (public.is_campaign_gm(campaign_id))
with check (public.is_campaign_gm(campaign_id));

drop policy if exists "GM deletes sessions" on public.sessions;
create policy "GM deletes sessions"
on public.sessions for delete to authenticated
using (public.is_campaign_gm(campaign_id));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('campaign-media', 'campaign-media', false, 5242880, array['image/jpeg', 'image/png'])
on conflict (id) do update
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png'];

drop policy if exists "Campaign members read campaign media" on storage.objects;
create policy "Campaign members read campaign media"
on storage.objects for select to authenticated
using (
  bucket_id = 'campaign-media'
  and array_length(storage.foldername(name), 1) = 2
  and public.is_campaign_member(((storage.foldername(name))[1])::uuid)
);

drop policy if exists "Players upload character portraits" on storage.objects;
create policy "Players upload character portraits"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'campaign-media'
  and array_length(storage.foldername(name), 1) = 2
  and (storage.foldername(name))[2] = 'characters'
  and public.is_campaign_player(((storage.foldername(name))[1])::uuid)
);

drop policy if exists "GM uploads session maps" on storage.objects;
create policy "GM uploads session maps"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'campaign-media'
  and array_length(storage.foldername(name), 1) = 2
  and (storage.foldername(name))[2] = 'sessions'
  and public.is_campaign_gm(((storage.foldername(name))[1])::uuid)
);

drop policy if exists "Campaign members delete own media or GM deletes media" on storage.objects;
create policy "Campaign members delete own media or GM deletes media"
on storage.objects for delete to authenticated
using (
  bucket_id = 'campaign-media'
  and array_length(storage.foldername(name), 1) = 2
  and (
    public.is_campaign_gm(((storage.foldername(name))[1])::uuid)
    or (
      (storage.foldername(name))[2] = 'characters'
      and exists (
        select 1 from public.characters c
        where c.portrait_path = storage.objects.name
          and c.user_id = (select auth.uid())
      )
    )
  )
);
