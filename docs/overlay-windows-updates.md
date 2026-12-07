# Atualizações privadas do overlay para Windows x64

O ZIP 0.2.1 não se atualiza sozinho. A primeira versão com instalador NSIS
assinado e atualizador precisa ser baixada e instalada uma vez. O ZIP e o
download existente do Battle Pass não são modificados por este canal.

## Contrato

Feed Generic do Electron Builder: '/api/overlay/updates/win-x64/'.
Enviar 'Authorization: Bearer <token-do-dispositivo>' em **todas** as
requisições. O servidor revalida a sessão do dispositivo e o Battle Pass.
Esse caminho nunca redireciona, nunca usa cache compartilhado e não
retorna URL ou credencial do bucket.

GET e HEAD aceitam 'latest.yml', 'FORMULADOTA-Overlay-Setup-<versão>.exe'
e, se publicado, o mesmo nome com '.blockmap'. O instalador responde com
Content-Length e aceita um intervalo de bytes por requisição. Comece com
download completo, sem atualizações diferenciais: versões antigas do
blockmap não são servidas. O cliente também deve validar o SHA-512 e o
publicador Authenticode antes da instalação.

| HTTP | Significado |
| --- | --- |
| 401 | Token ausente, revogado, expirado ou substituído |
| 403 | Assinatura inativa |
| 404 | Canal desligado ou artefato fora da lista |
| 416 | Intervalo de bytes inválido |
| 429 | Limite de requisições |
| 503 | Falha no serviço ou pacote configurado ausente |

## Publicar somente depois do teste de atualização assinada

1. Produzir instalador x64, assinar e verificar Authenticode com o
   publicador esperado. Calcular o SHA-512 **do .exe depois de assinado**,
   representado em Base64 canônico (não SHA-256, nem hexadecimal).
2. Fazer upload para o R2 privado. A chave é
   'updates/win-x64/<versão>/<sha512-base64url-sem-padding>/FORMULADOTA-Overlay-Setup-<versão>.exe'.
   O diretório Base64URL troca '+' por '-', '/' por '_' e remove o '=='.
   Se houver blockmap compatível, enviar para a mesma chave com '.blockmap'.
   Não sobrescrever objetos; cada binário assinado tem sua própria chave.
3. Configurar o binding no ambiente homologado:
   'OVERLAY_WINDOWS_UPDATE_RELEASE=<versão-estável>:<sha512-base64>'.
   É uma configuração de release, não uma credencial. O feed é gerado pelo
   Worker; não subir 'latest.yml' no R2. Valor ausente ou inválido desliga
   o canal (404 para cliente autorizado).
4. Conferir download e assinatura em Windows limpo com Battle Pass ativo e
   negar com sessão expirada, dispositivo substituído e assinatura inativa.
   Confirmar que preferências/ativação sobrevivem, que o update não força
   reinício durante o jogo, e que uma falha de rede deixa o app atual intacto.
5. Só depois promover a configuração em produção. Para parar uma versão
   problemática, remover o binding ou devolver o ponteiro anterior.
   Clientes já atualizados não devem fazer downgrade automaticamente;
   corrigir e enviar uma versão numericamente superior.

Nota: o binding é a aprovação operacional para publicar um **arquivo já
assinado**. O Worker faz streaming e não executa arquivos nem valida
Authenticode; esta validação é feita no release e novamente pelo updater.