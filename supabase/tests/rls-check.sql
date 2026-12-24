-- The Rishav App · Row Level Security check
-- Paste into the Supabase SQL Editor and run, AFTER the migration and AFTER
-- creating your account (and after every other migration, up to the vault).
-- Every row of the result should say PASS.
--
-- It impersonates three people inside the database (no real second account
-- needed): a signed-out visitor, another signed-in user, and you. Anything it
-- writes is rolled back, so it never changes your data.

create temp table if not exists rls_results (n int, check_name text, expected text, actual text);
truncate rls_results;

do $$
declare
  owner_id uuid;
  stranger_id uuid := gen_random_uuid();
  p_id uuid := gen_random_uuid();
  t_id uuid := gen_random_uuid();
  g_id uuid := gen_random_uuid();
  h_id uuid := gen_random_uuid();
  res_id uuid := gen_random_uuid();
  pers_id uuid := gen_random_uuid();
  acc_id uuid := gen_random_uuid();
  doc_id uuid := gen_random_uuid();
  bs_check text[];
  c int;
  outcome text;
  r text[] := '{}';  -- triples: name, expected, actual
begin
  select id into owner_id from auth.users order by created_at limit 1;
  if owner_id is null then
    raise exception 'No account found. Create your account first, then run this again.';
  end if;

  -- Every probe runs in its own sub-block that ends by raising 'undo', which
  -- rolls back its writes and its role switch; the counts survive in variables.

  -- 1. Signed-out visitor reads profiles.
  begin
    set local role anon;
    begin
      select count(*) into c from public.profiles;
      outcome := c || ' rows';
    exception when insufficient_privilege then
      outcome := 'blocked';
    end;
    raise exception 'undo';
  exception when raise_exception then null;
  end;
  r := r || array['Signed-out visitor reads profiles', 'blocked', outcome];

  -- 2. Signed-out visitor reads preferences.
  begin
    set local role anon;
    begin
      select count(*) into c from public.user_preferences;
      outcome := c || ' rows';
    exception when insufficient_privilege then
      outcome := 'blocked';
    end;
    raise exception 'undo';
  exception when raise_exception then null;
  end;
  r := r || array['Signed-out visitor reads preferences', 'blocked', outcome];

  -- 3–6. Another signed-in user.
  begin
    perform set_config('request.jwt.claims',
      json_build_object('sub', stranger_id, 'role', 'authenticated')::text, true);
    set local role authenticated;

    select count(*) into c from public.profiles;
    r := r || array['Another user reads profiles', '0 rows', c || ' rows'];

    select count(*) into c from public.user_preferences;
    r := r || array['Another user reads preferences', '0 rows', c || ' rows'];

    update public.user_preferences set theme = 'dark' where user_id = owner_id;
    get diagnostics c = row_count;
    r := r || array['Another user changes your preferences', '0 rows', c || ' rows'];

    begin
      insert into public.user_preferences (user_id) values (owner_id);
      outcome := 'allowed';
    exception
      when insufficient_privilege then outcome := 'blocked';
      -- Stopped only because your row already exists: the privacy rule didn't fire.
      when unique_violation then outcome := 'not blocked by RLS';
    end;
    r := r || array['Another user writes a row as you', 'blocked', outcome];

    raise exception 'undo';
  exception when raise_exception then null;
  end;

  -- 7–10. You.
  begin
    perform set_config('request.jwt.claims',
      json_build_object('sub', owner_id, 'role', 'authenticated')::text, true);
    set local role authenticated;

    select count(*) into c from public.profiles where id = owner_id;
    r := r || array['You read your profile', '1 rows', c || ' rows'];

    select count(*) into c from public.user_preferences where user_id = owner_id and currency = 'NPR';
    r := r || array['You read your preferences (NPR)', '1 rows', c || ' rows'];

    update public.user_preferences set theme = 'system' where user_id = owner_id;
    get diagnostics c = row_count;
    r := r || array['You change your preferences', '1 rows', c || ' rows'];

    begin
      delete from public.profiles where id = owner_id;
      get diagnostics c = row_count;
      outcome := c || ' rows';
    exception when insufficient_privilege then
      outcome := 'blocked';
    end;
    r := r || array['You delete your profile from the app', 'blocked', outcome];

    raise exception 'undo';
  exception when raise_exception then null;
  end;

  -- 11. Signed-out visitor reads tasks (Phase 2a tables).
  begin
    set local role anon;
    begin
      select count(*) into c from public.tasks;
      outcome := c || ' rows';
    exception when insufficient_privilege then
      outcome := 'blocked';
    end;
    raise exception 'undo';
  exception when raise_exception then null;
  end;
  r := r || array['Signed-out visitor reads tasks', 'blocked', outcome];

  -- 12–17. You add a project with a task, a step and a reminder; then another
  -- user tries to see, change, take over or delete them. All rolled back.
  begin
    perform set_config('request.jwt.claims',
      json_build_object('sub', owner_id, 'role', 'authenticated')::text, true);
    set local role authenticated;

    insert into public.projects (id, name, created_at, updated_at) values (p_id, 'RLS check', now(), now());
    insert into public.tasks (id, project_id, title, created_at, updated_at) values (t_id, p_id, 'RLS check', now(), now());
    insert into public.subtasks (id, task_id, title, created_at, updated_at) values (gen_random_uuid(), t_id, 'RLS check', now(), now());
    insert into public.task_reminders (id, task_id, fire_at, created_at, updated_at) values (gen_random_uuid(), t_id, now(), now(), now());
    select count(*) into c from public.tasks where id = t_id and user_id = owner_id;
    r := r || array['You back up a task (owned by you)', '1 rows', c || ' rows'];

    begin
      delete from public.tasks where id = t_id;
      get diagnostics c = row_count;
      outcome := c || ' rows';
    exception when insufficient_privilege then
      outcome := 'blocked';
    end;
    r := r || array['Hard-deleting a task (only soft delete allowed)', 'blocked', outcome];

    perform set_config('request.jwt.claims',
      json_build_object('sub', stranger_id, 'role', 'authenticated')::text, true);

    select count(*) into c from (
      select id from public.projects where id = p_id
      union all select id from public.tasks where id = t_id
      union all select id from public.subtasks where task_id = t_id
      union all select id from public.task_reminders where task_id = t_id
    ) visible;
    r := r || array['Another user reads your projects, tasks, steps, reminders', '0 rows', c || ' rows'];

    update public.tasks set title = 'changed' where id = t_id;
    get diagnostics c = row_count;
    r := r || array['Another user changes your task', '0 rows', c || ' rows'];

    begin
      insert into public.tasks (id, user_id, title, created_at, updated_at)
        values (gen_random_uuid(), owner_id, 'as you', now(), now());
      outcome := 'allowed';
    exception when insufficient_privilege then
      outcome := 'blocked';
    end;
    r := r || array['Another user adds a task as you', 'blocked', outcome];

    -- Their own row, pointing at your project or task (needs migration
    -- 20261216000002_plan_same_owner_links.sql).
    begin
      insert into public.tasks (id, project_id, title, created_at, updated_at)
        values (gen_random_uuid(), p_id, 'in your project', now(), now());
      outcome := 'allowed';
    exception when foreign_key_violation or insufficient_privilege then
      outcome := 'blocked';
    end;
    r := r || array['Another user puts their task in your project', 'blocked', outcome];

    begin
      insert into public.subtasks (id, task_id, title, created_at, updated_at)
        values (gen_random_uuid(), t_id, 'on your task', now(), now());
      outcome := 'allowed';
    exception when foreign_key_violation or insufficient_privilege then
      outcome := 'blocked';
    end;
    r := r || array['Another user adds a step to your task', 'blocked', outcome];

    -- The backup writes "insert, or update if the id exists": make sure that
    -- can't be used to overwrite someone else's row.
    begin
      insert into public.tasks (id, title, created_at, updated_at) values (t_id, 'taken over', now(), now())
        on conflict (id) do update set title = excluded.title;
      get diagnostics c = row_count;
      outcome := c || ' rows';
    exception when insufficient_privilege then
      outcome := 'blocked';
    end;
    r := r || array['Another user overwrites your task by its id', 'blocked', outcome];

    raise exception 'undo';
  exception when raise_exception then null;
  end;

  -- 20. Signed-out visitor reads habits (Phase 2b tables).
  begin
    set local role anon;
    begin
      select count(*) into c from public.habits;
      outcome := c || ' rows';
    exception when insufficient_privilege then
      outcome := 'blocked';
    end;
    raise exception 'undo';
  exception when raise_exception then null;
  end;
  r := r || array['Signed-out visitor reads habits', 'blocked', outcome];

  -- 21–27. You add a goal with a step, a habit with a log, and a resolution
  -- linking both; then another user tries to see, change or link to them.
  -- Needs migration 20261217000001_growth_tables.sql. All rolled back.
  begin
    perform set_config('request.jwt.claims',
      json_build_object('sub', owner_id, 'role', 'authenticated')::text, true);
    set local role authenticated;

    insert into public.goals (id, title, timeframe, created_at, updated_at) values (g_id, 'RLS check', 'long', now(), now());
    insert into public.milestones (id, goal_id, title, created_at, updated_at) values (gen_random_uuid(), g_id, 'RLS check', now(), now());
    insert into public.habits (id, name, schedule, created_at, updated_at) values (h_id, 'RLS check', '{"kind":"daily"}', now(), now());
    insert into public.habit_logs (id, habit_id, day, count, created_at, updated_at) values (gen_random_uuid(), h_id, current_date, 1, now(), now());
    insert into public.resolutions (id, year, title, goal_id, created_at, updated_at) values (res_id, 2026, 'RLS check', g_id, now(), now());
    insert into public.resolution_habits (id, resolution_id, habit_id, created_at, updated_at) values (gen_random_uuid(), res_id, h_id, now(), now());
    select count(*) into c from public.habits where id = h_id and user_id = owner_id;
    r := r || array['You back up a habit (owned by you)', '1 rows', c || ' rows'];

    perform set_config('request.jwt.claims',
      json_build_object('sub', stranger_id, 'role', 'authenticated')::text, true);

    select count(*) into c from (
      select id from public.goals where id = g_id
      union all select id from public.milestones where goal_id = g_id
      union all select id from public.habits where id = h_id
      union all select id from public.habit_logs where habit_id = h_id
      union all select id from public.resolutions where id = res_id
      union all select id from public.resolution_habits where resolution_id = res_id
    ) visible;
    r := r || array['Another user reads your goals, habits, logs, resolutions', '0 rows', c || ' rows'];

    update public.habits set name = 'changed' where id = h_id;
    get diagnostics c = row_count;
    r := r || array['Another user changes your habit', '0 rows', c || ' rows'];

    begin
      insert into public.habit_logs (id, habit_id, day, count, created_at, updated_at)
        values (gen_random_uuid(), h_id, current_date, 5, now(), now());
      outcome := 'allowed';
    exception when foreign_key_violation or insufficient_privilege then
      outcome := 'blocked';
    end;
    r := r || array['Another user logs a day on your habit', 'blocked', outcome];

    begin
      insert into public.milestones (id, goal_id, title, created_at, updated_at)
        values (gen_random_uuid(), g_id, 'on your goal', now(), now());
      outcome := 'allowed';
    exception when foreign_key_violation or insufficient_privilege then
      outcome := 'blocked';
    end;
    r := r || array['Another user adds a step to your goal', 'blocked', outcome];

    begin
      insert into public.resolutions (id, year, title, goal_id, created_at, updated_at)
        values (gen_random_uuid(), 2026, 'with your goal', g_id, now(), now());
      outcome := 'allowed';
    exception when foreign_key_violation or insufficient_privilege then
      outcome := 'blocked';
    end;
    r := r || array['Another user links your goal to their resolution', 'blocked', outcome];

    begin
      declare their_res uuid := gen_random_uuid();
      begin
        insert into public.resolutions (id, year, title, created_at, updated_at)
          values (their_res, 2026, 'theirs', now(), now());
        insert into public.resolution_habits (id, resolution_id, habit_id, created_at, updated_at)
          values (gen_random_uuid(), their_res, h_id, now(), now());
        outcome := 'allowed';
      end;
    exception when foreign_key_violation or insufficient_privilege then
      outcome := 'blocked';
    end;
    r := r || array['Another user links your habit to their resolution', 'blocked', outcome];

    raise exception 'undo';
  exception when raise_exception then null;
  end;

  -- 28. Signed-out visitor reads people (Phase 2c tables).
  begin
    set local role anon;
    begin
      select count(*) into c from public.people;
      outcome := c || ' rows';
    exception when insufficient_privilege then
      outcome := 'blocked';
    end;
    raise exception 'undo';
  exception when raise_exception then null;
  end;
  r := r || array['Signed-out visitor reads people', 'blocked', outcome];

  -- 29–33. You add a person with a birthday; then another user tries to see,
  -- change, add a date to or take over them. Needs migration
  -- 20261218000001_people_tables.sql. 34: a Nepali (BS) date on day 32
  -- saves. 35: a date set to ring as an alarm saves. All rolled back.
  begin
    perform set_config('request.jwt.claims',
      json_build_object('sub', owner_id, 'role', 'authenticated')::text, true);
    set local role authenticated;

    insert into public.people (id, name, phone, created_at, updated_at) values (pers_id, 'RLS check', '+1 555 0100', now(), now());
    insert into public.important_dates (id, person_id, kind, month, day, created_at, updated_at) values (gen_random_uuid(), pers_id, 'birthday', 3, 14, now(), now());
    select count(*) into c from public.people where id = pers_id and user_id = owner_id;
    r := r || array['You back up a person (owned by you)', '1 rows', c || ' rows'];

    -- 34 (listed after 33). Needs migration 20261219000001_calendar_columns.sql.
    insert into public.important_dates (id, person_id, kind, label, calendar, month, day, created_at, updated_at)
      values (gen_random_uuid(), pers_id, 'custom', 'Nepali date', 'bs', 3, 32, now(), now());
    select count(*) into c from public.important_dates where person_id = pers_id and calendar = 'bs' and day = 32;
    bs_check := array['You back up a Nepali date on day 32', '1 rows', c || ' rows'];

    -- 35 (listed last). Needs migration 20261224000001_alert_style.sql.
    insert into public.important_dates (id, person_id, kind, month, day, alert_style, remind_time, created_at, updated_at)
      values (gen_random_uuid(), pers_id, 'anniversary', 5, 1, 'alarm', '07:30', now(), now());
    select count(*) into c from public.important_dates where person_id = pers_id and alert_style = 'alarm' and remind_time = '07:30';
    bs_check := bs_check || array['You back up a date with an alarm', '1 rows', c || ' rows'];

    perform set_config('request.jwt.claims',
      json_build_object('sub', stranger_id, 'role', 'authenticated')::text, true);

    select count(*) into c from (
      select id from public.people where id = pers_id
      union all select id from public.important_dates where person_id = pers_id
    ) visible;
    r := r || array['Another user reads your people and their dates', '0 rows', c || ' rows'];

    update public.people set phone = 'changed' where id = pers_id;
    get diagnostics c = row_count;
    r := r || array['Another user changes your person', '0 rows', c || ' rows'];

    begin
      insert into public.important_dates (id, person_id, kind, month, day, created_at, updated_at)
        values (gen_random_uuid(), pers_id, 'anniversary', 1, 1, now(), now());
      outcome := 'allowed';
    exception when foreign_key_violation or insufficient_privilege then
      outcome := 'blocked';
    end;
    r := r || array['Another user adds a date to your person', 'blocked', outcome];

    begin
      insert into public.people (id, name, created_at, updated_at) values (pers_id, 'taken over', now(), now())
        on conflict (id) do update set name = excluded.name;
      get diagnostics c = row_count;
      outcome := c || ' rows';
    exception when insufficient_privilege then
      outcome := 'blocked';
    end;
    r := r || array['Another user overwrites your person by its id', 'blocked', outcome];
    r := r || bs_check;

    raise exception 'undo';
  exception when raise_exception then null;
  end;

  -- 36. Signed-out visitor reads transactions.
  begin
    set local role anon;
    begin
      select count(*) into c from public.transactions;
      outcome := c || ' rows';
    exception when insufficient_privilege then
      outcome := 'blocked';
    end;
    raise exception 'undo';
  exception when raise_exception then null;
  end;
  r := r || array['Signed-out visitor reads transactions', 'blocked', outcome];

  -- 37-40. You add an account and an expense; then another user tries to see,
  -- change or use them. Needs migration 20261224000002_money_tables.sql.
  begin
    perform set_config('request.jwt.claims',
      json_build_object('sub', owner_id, 'role', 'authenticated')::text, true);
    set local role authenticated;

    insert into public.accounts (id, name, type, created_at, updated_at) values (acc_id, 'RLS check', 'cash', now(), now());
    insert into public.transactions (id, type, amount, account_id, day, category, created_at, updated_at)
      values (gen_random_uuid(), 'expense', 100, acc_id, current_date, 'food', now(), now());
    select count(*) into c from public.transactions where account_id = acc_id and user_id = owner_id;
    r := r || array['You back up an account and an expense', '1 rows', c || ' rows'];

    perform set_config('request.jwt.claims',
      json_build_object('sub', stranger_id, 'role', 'authenticated')::text, true);

    select count(*) into c from (
      select id from public.accounts where id = acc_id
      union all select id from public.transactions where account_id = acc_id
    ) visible;
    r := r || array['Another user reads your money', '0 rows', c || ' rows'];

    update public.accounts set opening_balance = 1 where id = acc_id;
    get diagnostics c = row_count;
    r := r || array['Another user changes your account', '0 rows', c || ' rows'];

    begin
      insert into public.transactions (id, type, amount, account_id, day, category, created_at, updated_at)
        values (gen_random_uuid(), 'expense', 100, acc_id, current_date, 'food', now(), now());
      outcome := 'allowed';
    exception when foreign_key_violation or insufficient_privilege then
      outcome := 'blocked';
    end;
    r := r || array['Another user adds a transaction to your account', 'blocked', outcome];

    raise exception 'undo';
  exception when raise_exception then null;
  end;

  -- 41-42. Every table, including any added later: locked, and closed to visitors.
  select count(*) into c from pg_class t join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public' and t.relkind = 'r' and not t.relrowsecurity;
  r := r || array['Tables without Row Level Security', '0 tables', c || ' tables'];
  select count(*) into c from pg_class t join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public' and t.relkind = 'r'
      and has_table_privilege('anon', t.oid, 'select, insert, update, delete');
  r := r || array['Tables a signed-out visitor can touch', '0 tables', c || ' tables'];

  -- 43. The files' bucket is private.
  select case when public then 'public' else 'private' end into outcome
    from storage.buckets where id = 'documents';
  r := r || array['The documents bucket', 'private', coalesce(outcome, 'missing')];

  -- 44-48. You add a document and its file; then another user tries to reach them.
  begin
    perform set_config('request.jwt.claims',
      json_build_object('sub', owner_id, 'role', 'authenticated')::text, true);
    set local role authenticated;
    insert into public.documents (id, name, created_at, updated_at) values (doc_id, 'RLS check', now(), now());
    insert into public.document_versions (id, document_id, version, storage_path, file_name, file_type, file_size, created_at, updated_at)
      values (gen_random_uuid(), doc_id, 1, owner_id || '/rls-check.pdf', 'a.pdf', 'application/pdf', 1, now(), now());
    insert into storage.objects (bucket_id, name) values ('documents', owner_id || '/rls-check.pdf');
    select count(*) into c from storage.objects where bucket_id = 'documents' and name = owner_id || '/rls-check.pdf';
    r := r || array['You add a document and its file', '1 rows', c || ' rows'];

    perform set_config('request.jwt.claims',
      json_build_object('sub', stranger_id, 'role', 'authenticated')::text, true);
    select count(*) into c from (
      select id from public.documents where id = doc_id
      union all select id from public.document_versions where document_id = doc_id
    ) visible;
    r := r || array['Another user reads your documents', '0 rows', c || ' rows'];
    select count(*) into c from storage.objects where bucket_id = 'documents';
    r := r || array['Another user finds your files', '0 rows', c || ' rows'];
    begin
      insert into storage.objects (bucket_id, name) values ('documents', owner_id || '/planted.pdf');
      outcome := 'allowed';
    exception when insufficient_privilege then
      outcome := 'blocked';
    end;
    r := r || array['Another user puts a file in your folder', 'blocked', outcome];
    begin
      insert into public.document_versions (id, document_id, version, storage_path, file_name, file_type, file_size, created_at, updated_at)
        values (gen_random_uuid(), doc_id, 2, stranger_id || '/x.pdf', 'x.pdf', 'application/pdf', 1, now(), now());
      outcome := 'allowed';
    exception when foreign_key_violation or insufficient_privilege then
      outcome := 'blocked';
    end;
    r := r || array['Another user adds a version to your document', 'blocked', outcome];
    raise exception 'undo';
  exception when raise_exception then null;
  end;

  for i in 1 .. array_length(r, 1) / 3 loop
    insert into rls_results values (i, r[i * 3 - 2], r[i * 3 - 1], r[i * 3]);
  end loop;
end;
$$;

select
  n as "#",
  check_name as "check",
  expected,
  actual,
  case when actual = expected or (expected = 'blocked' and actual = '0 rows') then 'PASS' else 'FAIL' end as result
from rls_results
order by n;
