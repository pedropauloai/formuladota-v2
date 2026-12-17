# FORMULADOTA | Guardas do catálogo e das trocas

**Candidato de homologação. Sem instalação automática.** Base a3aaad5b. Este
lote não cadastra moldura, fundo, selo, preço, saldo, flag ou benefício. Não
altera a matemática do ganho, o checkout, a conversão, o extrato ou a política
de aquisição. A ponte visual #463 continua uma entrega separada.

## Contrato

| Estado | Catálogo para visitante/conta alheia | Equipar | Trocar por Shards |
| --- | --- | --- | --- |
| Ativo com regra legada | Sim | Nível, gratuidade ou posse, conforme o item | Só se `troca_shards=true` e o requisito for de mérito |
| Ativo, mérito novo sem autorização de troca | Sim | Pela regra vigente de nível | Não |
| Inativo, sem posse | Não | Não | Não |
| Inativo, com posse | Só na coleção da conta que o possui | O dono pode equipar, retirar e restaurar | Não |

O visual equipado de uma peça arquivada continua sendo público **se a pessoa a
equipou e a possui**. A RPC de leitura devolve apenas `slot` e `asset_ref` para um
perfil, não lista de peças, origem da aquisição ou nomes. O perfil e o
miniperfil usam o mesmo resultado. O navegador continua sem poder gravar
catálogo, posse, preço ou Shards. Não retire do catálogo uma peça de nível
ocupando um slot sem posse materializada; o candidato interrompe nessa situação,
em vez de esconder o que a conta equipou.

A 224 precificava qualquer item de mérito ativo. A coluna nova nasce falsa.
O candidato preserva apenas os **27 casos já praticados pelos seeds locais da
080/082/151**, se estiverem ativos e com requisito de mérito: os preços atuais
não mudam. Não é uma aprovação de preços ou uma oferta nova. Se houver um
cosmético ativo de mérito fora da lista em outro ambiente, a transação inteira
falha, sem decidir quem deveria perder o direito de comprar. Não mudar para
`kind=merito` para tentar cadastrar uma troca no futuro. A decisão sobre as
peças inéditas e sobre qualquer benefício do passe continua fora deste recorte.

## Testar sem rede

Na raiz, com as dependências do repositório já instaladas:

```bash
node node_modules/vitest/vitest.mjs run -c scripts/cosmeticos/guardas/vitest.config.ts
node node_modules/vitest/vitest.mjs run \
  src/lib/queries/cosmeticos-acesso.test.ts src/actions/public-profile.test.ts \
  src/lib/loja/shards/trocas.test.ts src/lib/loja/shards/pacotes.test.ts \
  src/components/profile/miniperfil-equipado.test.ts \
  src/components/profile/progresso-equipado.test.ts src/components/cosmetics/equipamento-visual.test.ts
```

O teste SQL usa PGlite vazio, `users` e `profiles` mínimos, duas contas geradas
a cada execução e papéis simulados. Executa os seeds 080/082/151, a 081 e os
trechos reais de níveis/extrato/preço/troca/equipagem das 021/218/224. Cada
prova opera numa transação descartável depois da preparação. A troca de controle
debita uma única vez 1.000 Shards **sintéticos** do mesmo saldo inicial fictício;
os itens bloqueados não debitam nada. Os testes TS cobrem as ações e consultas
reais do app pelo SDK com transporte HTTP local simulado. Não cobrem checkout,
banco publicado, navegador ou permissões divergentes de um projeto Supabase.

## Ordem para uma futura entrega autorizada

1. Conferir **só o catálogo e a contagem de vínculos legados incompatíveis**,
   sem exportar dados de jogadores. Confirmar a lista dos 27 e as permissões
   efetivas no ambiente pretendido. Replicar primeiro em um Supabase descartável
   com PostgREST, anon e duas sessões independentes. Se a projeção não bater,
   parar, não fazer um backfill geral.
2. Após aprovação de migration, revisar a guarda de laboratório antes de dar um
   número ao SQL. `acesso-catalogo.candidato.sql` não está em
   `supabase/migrations` e recusa execução sem a opção explicitamente local que
   o ensaio configura. Não promover nem remover a guarda por engano. Seguir a
   regra do repositório para migrations (nunca `supabase db push`) e conferir os
   tipos gerados e as duas políticas na cópia de QA. Validar a função pública
   em `scripts/seguranca/funcoes-abertas.sql`.
3. O SQL precisa estar disponível antes do Worker que pede a coluna e a RPC.
   Manter cadastro e concessões novos desligados durante a troca. Antes de abrir
   a coleção nova, verificar perfil próprio, perfil público, seletor, vitrine,
   RPC, recarga e troca de um item antigo em homologação. Não usar conta real
   para validar débito ou compra. Só então avaliar publicar as peças e regras
   do lote 01 como mudança separada.
4. Para corrigir uma falha de interface, não reabrir as regras do banco, apagar
   peças ou revogar posses. Após liberar peças novas, manter a proteção do
   Worker que lista os preços: uma versão antiga não conhece `troca_shards` e
   pode reapresentar um preço bloqueado pelo banco. Suspender novas concessões
   se necessário e restaurar a interface compatível.

Referências: [PostgreSQL — políticas de linha](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)
e [Supabase — RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).
