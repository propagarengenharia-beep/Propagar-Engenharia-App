# Skill da Alexa: contagem do estoque

A pessoa fala com o Echo, a Amazon transforma a fala em texto e chama `POST /api/alexa` neste app. Não usa AWS nem IA paga.

- `gerar-modelo.mjs` gera `modelo-pt-BR.json` (frases e nome de chamada, hoje "secretária propagar"). Para trocar o nome, mude `NOME`, gere de novo e cole no JSON Editor da skill.
- `src/lib/contagem.ts` entende a frase e conduz a conversa; `src/lib/alexa.ts` monta a resposta; `src/app/api/alexa/route.ts` confere a assinatura da Amazon, a hora e o número da skill.
- Banco: migration `0029_contagem_estoque.sql` (tabela `contagens` e função `gravar_contagem`).
- Variáveis na Netlify: `ALEXA_SKILL_ID`, `ALEXA_LOGIN` e `ALEXA_SENHA` (secreta). O usuário da Alexa tem perfil Logística. Nenhuma delas vai para o repositório.
- Na skill, o endpoint é HTTPS com a opção de certificado curinga (wildcard), porque o endereço é um subdomínio de netlify.app.

Testes: `npm test` (conversa, com estoque de mentira) e `supabase/test/teste_contagem.sql` (regras do banco).
