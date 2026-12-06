# Licença do FORMULADOTA Overlay

O download privado do Battle Pass é uma proteção separada e permanece inalterado. O pacote Windows novo abre primeiro uma ativação de dispositivo; copiar o ZIP não transfere a sessão. Esta proteção não invalida cópias **antigas** do executável nem impede adulteração de um app que roda no PC do usuário. Não prometa DRM inviolável.

1. O aplicativo pede um código em POST /api/overlay/license/start e abre https://www.formuladota.com.br/overlay/ativar no navegador normal. A pessoa entra na conta, digita o código exibido no próprio aplicativo e confirma a substituição de eventual dispositivo anterior. Não se deve autorizar um código recebido de terceiros.
2. O aplicativo consulta POST /api/overlay/license/poll com o código privado (nunca enviado ao navegador) a cada 5 s por até 10 min. A troca é atômica e o código é consumido antes de devolver o token. Só a última aprovação pendente por conta pode ser trocada. A ativação em novo dispositivo revoga o token anterior quando finalizada.
3. POST /api/overlay/license/check usa exclusivamente o token no cabeçalho Authorization: Bearer. A cada consulta, confere novamente a assinatura. A sessão dura até 30 dias; 401 indica token inválido/revogado/expirado, 403 assinatura sem acesso. Erro de rede ou 503 não autoriza executar o HUD. O app não recebe dados da conta nesse fluxo.
4. Hashes (não credenciais) ficam em tabelas RLS sem acesso para anon/authenticated. Há limites por IP e por código/token/conta, no isolate (não substitui o WAF). Códigos expirados também são removidos oportunisticamente.

## Validação antes de liberar

- Rodar em banco local/preview e confirmar que anon/authenticated não podem consultar tabelas nem chamar RPCs.
- Aprovar logado com assinatura ativa e trocar token; a mesma consulta de pairing repetida não pode emitir outro token.
- Abrir duas ativações simultâneas de uma conta. Só a mais recentemente aprovada pode ser finalizada; após finalizar, o primeiro token deixa de funcionar.
- Cancelar ou simular expiração da assinatura em staging. O próximo check deve devolver 403; o HUD deve desligar mesmo se o ZIP continuar no computador.
- Provar que o pacote novo não abre o HUD com endpoint indisponível e que o fluxo de ativação reaparece sem a credencial da máquina.
- Não substituir o ZIP em produção até aplicar o schema, implantar a API e passar no teste integrado pelo Windows.
