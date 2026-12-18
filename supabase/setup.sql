-- Ferrnote: tabela na dane kont e-mail. Wklej całość w Supabase → SQL Editor → Run.
create table if not exists public.ferrnote_docs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  doc jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.ferrnote_docs enable row level security;

-- nowe projekty nie nadają uprawnień automatycznie
grant select, insert, update, delete on table public.ferrnote_docs to authenticated;
revoke all on table public.ferrnote_docs from anon;

-- każdy widzi i zmienia tylko swój wiersz
drop policy if exists "ferrnote_select_own" on public.ferrnote_docs;
drop policy if exists "ferrnote_insert_own" on public.ferrnote_docs;
drop policy if exists "ferrnote_update_own" on public.ferrnote_docs;
drop policy if exists "ferrnote_delete_own" on public.ferrnote_docs;
create policy "ferrnote_select_own" on public.ferrnote_docs for select to authenticated using ((select auth.uid()) = user_id);
create policy "ferrnote_insert_own" on public.ferrnote_docs for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "ferrnote_update_own" on public.ferrnote_docs for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "ferrnote_delete_own" on public.ferrnote_docs for delete to authenticated using ((select auth.uid()) = user_id);
