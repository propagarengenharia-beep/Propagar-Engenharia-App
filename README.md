# PROPAGAR APP

App da Propagar Engenharia para gestão de obras: RDO com fotos, avanço físico ponderado pelo contrato,
solicitações (pedido de material, retirada, organização da obra), estoque do galpão e logística.

Protótipo navegável com todas as telas combinadas: ver o artifact "PROPAGAR APP".

## Stack
- Next.js 15 (App Router) instalável como PWA
- Supabase: banco Postgres, login, fotos (Storage) e regras de acesso por perfil (RLS)
- Vercel para publicar

## Rodar localmente
1. `cp .env.example .env.local` e preencher com a URL e a chave anon do Supabase.
2. No Supabase (SQL Editor), rodar `supabase/migrations/0001_schema.sql`.
3. Gerar e rodar a carga das obras: `python3 supabase/gerar_seed.py` (lê `dados/obras.json`, que fica fora do git) e rodar `supabase/seed.sql`.
4. `npm install && npm run dev`.

## Regras de acesso
- Valores em R$ e pesos do contrato: só **diretor** (tabela `valores`). Os demais veem só o % de avanço.
- Só RDO **aprovado** conta no avanço. Só diretor ou engenheiro aprovam.
- Solicitações mudam de etapa só pela função `avancar_solicitacao` (valida perfil, exige foto na entrega/retirada/organização, baixa ou entrada no estoque e linha do tempo).
- Diretor, engenheiro marcam urgência (`marcar_urgente`).

Teste das regras em Postgres local: `supabase/test/stub_supabase.sql`, schema, seed e `supabase/test/teste_rls.sql`.
