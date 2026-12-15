# Prévia pública dos fundos de perfil

A página estática `/planos/previa-fundos.html` mostra o seletor real do perfil com três
fundos SVG originais. “Aplicar na prévia” só muda o perfil fictício da aba. Cancelar
ou escapar fecha o seletor sem aplicar; recarregar volta à Vigília do Rio. Não
habilita catálogo, desbloqueio, compra, equipar na conta ou Battle Pass.

O HTML fica fora da sessão e do layout do app (a extensão `.html` é excluída
do proxy). Não puxa dados de usuário, não mede visitas e não publica em Discord.
Tem noindex e política CSP que só permite o seu script por hash, sem conexões
nem formulários. O botão “Testar fundo” e “Aplicar na prévia” não são ações
servidoras. A página está em pt-BR.

## Manutenção

Com as dependências travadas do repositório instaladas, rode da raiz:

```bash
node scripts/cosmeticos/previa-fundos/build.mjs
node scripts/cosmeticos/previa-fundos/build.mjs --check
```

O gerador compila o seletor e os widgets usados no perfil com fixtures locais. Ele
rejeita imports do Supabase, ações reais e módulos de checkout/analytics. Atualize o
HTML regenerado se trocar o seletor/tokens do perfil. Não altere o HTML compilado à
mão. Os três desenhos estáticos em `public/cosmeticos/fundos/` são independentes
da equipe de molduras, reutilizáveis e não estão cadastrados como itens reais.
