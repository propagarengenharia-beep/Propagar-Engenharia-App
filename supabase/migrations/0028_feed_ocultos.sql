-- Diretoria exclui qualquer publicação direto no feed (pedido 30/12/2026).
-- Post livre continua sendo apagado de verdade (feed_posts). Relatório (RDO) e movimento de pedido
-- não são apagados: só saem do feed, para ninguém mais ver ali. O RDO e o pedido continuam no app.
create table if not exists feed_ocultos (
  post text primary key,            -- chave do feed: r<rdo>, e<evento>, p<post>
  por uuid default auth.uid() references profiles on delete set null,
  em timestamptz not null default now()
);
alter table feed_ocultos enable row level security;
drop policy if exists p_foc_sel on feed_ocultos;
drop policy if exists p_foc_ins on feed_ocultos;
drop policy if exists p_foc_del on feed_ocultos;
create policy p_foc_sel on feed_ocultos for select using (auth.role() = 'authenticated');
create policy p_foc_ins on feed_ocultos for insert with check (coalesce(e_diretor(), false));
create policy p_foc_del on feed_ocultos for delete using (coalesce(e_diretor(), false));
revoke all on feed_ocultos from anon;
grant select, insert, delete on feed_ocultos to authenticated;
