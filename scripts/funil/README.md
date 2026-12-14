# Medição do funil: leitura sem exportar sessões

Os scripts SQL continuam sendo a fonte das consultas. Para quem já tem acesso de leitura à Management API do projeto, gere o corpo JSON para o [endpoint de consulta somente leitura do Supabase](https://supabase.com/docs/reference/api/v1-read-only-query):

```sh
node scripts/funil/preparar-leitura.mjs semanal "$PUBLICADO_EM"
node scripts/funil/preparar-leitura.mjs youtube "$LINK_PUBLICADO_EM"
node scripts/funil/preparar-leitura.mjs instagram "$LINK_REELS_PUBLICADO_EM"
node --test scripts/funil/preparar-leitura.test.mjs
```

Informe o horário real de publicação, com segundos e fuso, não a hora do merge. As duas medições exigem sete dias completos; use o horário da ficha para ler a linha `ficha_meta` e o da home para `home`. Não rode a medição do YouTube antes de o link ser publicado. O gerador não se conecta ao banco e não lê nem pede credenciais.

No ambiente autorizado, use só o endpoint terminado em `/database/query/read-only`, que requer `database:read` (OAuth) ou `database_read` (token com escopo). Não substitua por chave de serviço nem pelo endpoint de escrita. Se o acesso não estiver disponível ou a API retornar erro, registre leitura indisponível e não zero. Só divulgue totais; eles não atribuem uma compra ao vídeo.

O modo `instagram` mede apenas a campanha `instagram / organic_social / relatorio_gratis / reels_piloto` e reaproveita a mesma regra de deduplicação por aba. O link pode ser compartilhado entre peças: nesse caso, os totais são do piloto, não de um vídeo. Não gerar janela até a publicação autorizada; alcance e retenção são métricas à parte nos Insights, não sessões do site.
