-- The Rishav App: documents, their folders and versions (Phase 4, PRD section 8)
-- The same columns as on the phone, plus user_id. Links only reach the same
-- owner's rows. Deleting is a soft delete. Runs as one transaction: if
-- anything fails, nothing is changed.
--
-- Down (manual, only if ever needed; deletes these tables and their data):
--   drop table if exists public.document_versions, public.documents, public.document_folders;
--   and drop the three "documents bucket" policies on storage.objects. Files stay in the bucket.

begin;

create table public.document_folders (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  parent_id uuid,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  unique (id, user_id)
);
create index document_folders_user_id on public.document_folders (user_id);

create table public.documents (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text check (description is null or char_length(description) <= 2000),
  category text not null default 'misc' check (category in ('identity', 'academic', 'employment', 'financial', 'legal', 'medical', 'projects', 'misc')),
  folder_id uuid,
  issue_day date,
  expiry_day date,
  institution text check (institution is null or char_length(institution) <= 100),
  qualification text check (qualification is null or char_length(qualification) <= 100),
  semester text check (semester is null or char_length(semester) <= 60),
  examination text check (examination is null or char_length(examination) <= 100),
  result_day date,
  tags text check (tags is null or char_length(tags) <= 2000),
  notes text check (notes is null or char_length(notes) <= 5000),
  favourite smallint not null default 0 check (favourite in (0, 1)),
  remind smallint not null default 0 check (remind in (0, 1)),
  remind_before integer not null default 30 check (remind_before between 0 and 365),
  alert_style text not null default 'notification' check (alert_style in ('notification', 'alarm')),
  remind_time text not null default '09:00' check (remind_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  archived_at timestamptz,
  trashed_at timestamptz,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  unique (id, user_id),
  constraint documents_folder_id_same_owner
    foreign key (folder_id, user_id) references public.document_folders (id, user_id)
);
create index documents_user_id on public.documents (user_id);
create index documents_folder_id on public.documents (folder_id);

create table public.document_versions (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  document_id uuid not null,
  version integer not null check (version between 1 and 10000),
  storage_path text not null check (char_length(storage_path) between 1 and 300),
  file_name text not null check (char_length(file_name) between 1 and 255),
  file_type text not null check (char_length(file_type) between 1 and 100),
  file_size integer not null check (file_size between 1 and 52428800),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  unique (id, user_id),
  constraint document_versions_document_id_same_owner
    foreign key (document_id, user_id) references public.documents (id, user_id),
  -- A file always sits in its owner's own folder in the bucket.
  check (starts_with(storage_path, user_id::text || '/'))
);
create index document_versions_user_id on public.document_versions (user_id);
create index document_versions_document_id on public.document_versions (document_id);

-- Row Level Security: only the owner reads, adds and changes rows. No deletes.
alter table public.document_folders enable row level security;
create policy "document_folders: owner can read" on public.document_folders for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "document_folders: owner can insert" on public.document_folders for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "document_folders: owner can update" on public.document_folders for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.document_folders from anon, authenticated;
grant select, insert, update on public.document_folders to authenticated;

alter table public.documents enable row level security;
create policy "documents: owner can read" on public.documents for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "documents: owner can insert" on public.documents for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "documents: owner can update" on public.documents for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.documents from anon, authenticated;
grant select, insert, update on public.documents to authenticated;

alter table public.document_versions enable row level security;
create policy "document_versions: owner can read" on public.document_versions for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "document_versions: owner can insert" on public.document_versions for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "document_versions: owner can update" on public.document_versions for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.document_versions from anon, authenticated;
grant select, insert, update on public.document_versions to authenticated;

-- The private place for the files. Each owner has one folder, named by their
-- user id, and can only touch files inside it. 50 MB a file, known types only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 52428800, array[
  'application/pdf', 'image/jpeg', 'image/png', 'image/heic', 'image/heif', 'image/webp',
  'text/plain', 'text/csv',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "documents bucket: owner can read" on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "documents bucket: owner can add" on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "documents bucket: owner can delete" on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;
