-- The Rishav App: notes, journal, memories and bookmarks (Phase 5, PRD section 9)
-- The same columns as on the phone, plus user_id. Links only reach the same
-- owner's rows. Deleting is a soft delete. Runs as one transaction: if
-- anything fails, nothing is changed.
--
-- Down (manual, only if ever needed; deletes these tables and their data):
--   drop table if exists public.bookmarks, public.memories, public.journal_entries, public.notes, public.collections;

begin;

create table public.collections (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('notes', 'bookmarks')),
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  unique (id, user_id)
);
create index collections_user_id on public.collections (user_id);

create table public.notes (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) <= 200),
  body text not null check (char_length(body) <= 100000),
  collection_id uuid,
  tags text check (tags is null or char_length(tags) <= 2000),
  note_ids text check (note_ids is null or char_length(note_ids) <= 8000),
  favourite smallint not null default 0 check (favourite in (0, 1)),
  pinned smallint not null default 0 check (pinned in (0, 1)),
  archived_at timestamptz,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  unique (id, user_id),
  constraint notes_collection_id_same_owner
    foreign key (collection_id, user_id) references public.collections (id, user_id)
);
create index notes_user_id on public.notes (user_id);
create index notes_collection_id on public.notes (collection_id);

create table public.journal_entries (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null default 'day' check (kind in ('day', 'custom', 'month', 'year')),
  calendar text not null default 'ad' check (calendar in ('ad', 'bs')),
  day date not null,
  title text check (title is null or char_length(title) <= 200),
  body text not null check (char_length(body) <= 100000),
  mood integer check (mood is null or mood between 1 and 5),
  tags text check (tags is null or char_length(tags) <= 2000),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  unique (id, user_id)
);
create index journal_entries_user_id on public.journal_entries (user_id);

create table public.memories (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  description text check (description is null or char_length(description) <= 20000),
  day date not null,
  location text check (location is null or char_length(location) <= 200),
  person_ids text check (person_ids is null or char_length(person_ids) <= 8000),
  document_ids text check (document_ids is null or char_length(document_ids) <= 8000),
  note_ids text check (note_ids is null or char_length(note_ids) <= 8000),
  tags text check (tags is null or char_length(tags) <= 2000),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  unique (id, user_id)
);
create index memories_user_id on public.memories (user_id);

create table public.bookmarks (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  url text not null check (char_length(url) between 1 and 2000),
  title text check (title is null or char_length(title) <= 300),
  description text check (description is null or char_length(description) <= 2000),
  collection_id uuid,
  tags text check (tags is null or char_length(tags) <= 2000),
  notes text check (notes is null or char_length(notes) <= 5000),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  unique (id, user_id),
  constraint bookmarks_collection_id_same_owner
    foreign key (collection_id, user_id) references public.collections (id, user_id)
);
create index bookmarks_user_id on public.bookmarks (user_id);
create index bookmarks_collection_id on public.bookmarks (collection_id);

-- Row Level Security: only the owner reads, adds and changes rows. No deletes.
alter table public.collections enable row level security;
create policy "collections: owner can read" on public.collections for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "collections: owner can insert" on public.collections for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "collections: owner can update" on public.collections for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.collections from anon, authenticated;
grant select, insert, update on public.collections to authenticated;

alter table public.notes enable row level security;
create policy "notes: owner can read" on public.notes for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "notes: owner can insert" on public.notes for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "notes: owner can update" on public.notes for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.notes from anon, authenticated;
grant select, insert, update on public.notes to authenticated;

alter table public.journal_entries enable row level security;
create policy "journal_entries: owner can read" on public.journal_entries for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "journal_entries: owner can insert" on public.journal_entries for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "journal_entries: owner can update" on public.journal_entries for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.journal_entries from anon, authenticated;
grant select, insert, update on public.journal_entries to authenticated;

alter table public.memories enable row level security;
create policy "memories: owner can read" on public.memories for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "memories: owner can insert" on public.memories for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "memories: owner can update" on public.memories for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.memories from anon, authenticated;
grant select, insert, update on public.memories to authenticated;

alter table public.bookmarks enable row level security;
create policy "bookmarks: owner can read" on public.bookmarks for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "bookmarks: owner can insert" on public.bookmarks for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "bookmarks: owner can update" on public.bookmarks for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.bookmarks from anon, authenticated;
grant select, insert, update on public.bookmarks to authenticated;

commit;
