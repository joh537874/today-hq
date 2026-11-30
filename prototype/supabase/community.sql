-- 커뮤니티 글 표. Supabase SQL Editor에서 한 번 실행한다.
-- 로그인이 없으므로 누구나 읽고 쓸 수 있고, 고치기·지우기는 막아 둔다.
-- 운영진은 대시보드에서 hidden을 true로 바꿔 글을 숨긴다.

create table if not exists public.hq_posts (
  id uuid primary key default gen_random_uuid(),
  ending text not null check (ending in ('adapter', 'insurgent', 'zealot', 'outlier')),
  hq int check (hq between 0 and 100),
  answer text not null check (char_length(answer) between 1 and 150),
  nick text not null check (char_length(nick) between 1 and 8),
  likes int not null default 0,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

-- 기존 테이블에도 답변 길이 제한을 적용한다.
alter table public.hq_posts drop constraint if exists hq_posts_answer_check;
alter table public.hq_posts add constraint hq_posts_answer_check
  check (char_length(answer) between 1 and 150);

alter table public.hq_posts enable row level security;

create policy "read visible posts" on public.hq_posts
  for select to anon using (hidden = false);

-- 새 글은 공감 0, 숨김 아님으로만 들어온다.
create policy "write a post" on public.hq_posts
  for insert to anon with check (likes = 0 and hidden = false);

-- 공감 수는 이 함수로만 올린다.
create or replace function public.hq_like(post_id uuid) returns void
language sql security definer set search_path = public as $$
  update public.hq_posts set likes = likes + 1 where id = post_id and hidden = false;
$$;

grant execute on function public.hq_like(uuid) to anon;

-- 공감 해제. 공감 수를 하나 내린다(0 아래로는 내려가지 않는다).
create or replace function public.hq_unlike(post_id uuid) returns void
language sql security definer set search_path = public as $$
  update public.hq_posts set likes = greatest(likes - 1, 0) where id = post_id and hidden = false;
$$;

grant execute on function public.hq_unlike(uuid) to anon;
