# Atualizações privadas do overlay para Windows x64

O ZIP 0.2.1 não se atualiza sozinho. A primeira versão com instalador NSIS
com chave pública Ed25519 do projeto precisa ser baixada e instalada uma vez.
O Windows ainda pode mostrar aviso de publicador no primeiro instalador.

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
assinatura Ed25519 do manifesto (versão, digest e tamanho) antes da instalação.
A chave pública fica no app; a chave privada não vai para o Git nem para o Worker.

| HTTP | Significado |
| --- | --- |
| 401 | Token ausente, revogado, expirado ou substituído |
| 403 | Assinatura inativa |
| 404 | Canal desligado ou artefato fora da lista |
| 416 | Intervalo de bytes inválido |
| 429 | Limite de requisições |
| 503 | Falha no serviço ou pacote configurado ausente |

## Publicar somente depois do teste de atualização assinada

1. Produzir instalador x64 com a chave pública de produção incorporada. Assinar
   os metadados do arquivo final com a chave privada protegida e obter SHA-512
   e assinatura em Base64 canônico. Não publicar artefatos de laboratório.
2. Fazer upload para o R2 privado. A chave é
   'updates/win-x64/<versão>/<sha512-base64url-sem-padding>/FORMULADOTA-Overlay-Setup-<versão>.exe'.
   O diretório Base64URL troca '+' por '-', '/' por '_' e remove o '=='.
   Se houver blockmap compatível, enviar para a mesma chave com '.blockmap'.
   Não sobrescrever objetos; cada binário assinado tem sua própria chave.
3. Configurar o binding no ambiente homologado:
   'OVERLAY_WINDOWS_UPDATE_RELEASE=<versão-estável>:<sha512-base64>:<assinatura-base64>'.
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
assinado**. O Worker só faz streaming. O cliente valida assinatura e conteúdo antes de executar o instalador.