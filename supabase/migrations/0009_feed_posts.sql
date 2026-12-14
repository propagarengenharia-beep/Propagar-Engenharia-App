-- Post livre no feed (foto/vídeo + recado), feito pelo botão +
create table if not exists feed_posts (
  id uuid primary key default gen_random_uuid(),
  obra_id text references obras on delete cascade,
  texto text not null default '',
  midias jsonb not null default '[]'::jsonb,   -- [{"path":"feed/<id>/<arq>","tipo":"foto"|"video"}]
  user_id uuid not null references profiles on delete cascade default auth.uid(),
  em timestamptz not null default now()
);
create index if not exists feed_posts_em on feed_posts(em desc);
alter table feed_posts enable row level security;
drop policy if exists p_fpost_sel on feed_posts;
drop policy if exists p_fpost_ins on feed_posts;
drop policy if exists p_fpost_del on feed_posts;
create policy p_fpost_sel on feed_posts for select using (e_interno() and (obra_id is null or ve_obra(obra_id)));
create policy p_fpost_ins on feed_posts for insert with check (user_id = auth.uid() and e_interno() and (obra_id is null or ve_obra(obra_id)));
create policy p_fpost_del on feed_posts for delete using (user_id = auth.uid() or e_diretor());
select 'ok' as status;
