// Política de privacidade do FORMULADOTA (Lei Geral de Proteção de Dados, Lei 13.709/2018). Só em português.
// Cada item reflete o que o código faz; o inventário que a sustenta está na nota da loja de 01/12/2026.

import type { LegalDoc } from "./types";

const DISCORD = { href: "https://discord.com/invite/USntaFRS6x", label: "Discord oficial do FORMULADOTA", external: true };

export const PRIVACIDADE: LegalDoc = {
  title: "Política de privacidade",
  updatedAt: "02/12/2026",
  sections: [
    {
      title: "Quem cuida dos seus dados",
      paragraphs: [
        "Pedro Paulo de Assis Coelho (PPA), CPF 135.652.196-70, responsável pelo FORMULADOTA e pelo site www.formuladota.com.br. Para qualquer pedido sobre os seus dados, fale com ele pelo Discord oficial.",
      ],
      link: DISCORD,
    },
    {
      title: "O que o site guarda",
      items: [
        "Conta: ao entrar com o Discord, o id do Discord, o nome, a foto e o e-mail.",
        "Steam: ao vincular, o SteamID, o nome e a foto da Steam. Com o SteamID, o site lê dados públicos das suas partidas na OpenDota e na STRATZ (medalha, MMR, heróis e partidas).",
        "Perfil: o que você preencher, como recado, heróis favoritos, redes sociais, região e foto.",
        "Compras: nome, e-mail, WhatsApp e as respostas do formulário de cada serviço (usuário do Discord, ID do Dota, MMR e observações), mais o pedido, o valor, o meio de pagamento e a confirmação do Mercado Pago. O CPF ou CNPJ e os dados do cartão vão direto para o Mercado Pago e não ficam guardados no site.",
        "Fila: as partidas que você joga com o PPA, o seu saldo e o extrato.",
        "Mensagens: as mensagens diretas e os chats do grupo, do lobby e das salas. Uma denúncia guarda a cópia da mensagem denunciada.",
        "Sala de voz: a voz e a tela passam pelo servidor de mídia em tempo real e não são gravadas. O site guarda o registro de acesso (IP, navegador, entrada e saída) e medidas da conexão.",
        "Presença: quando você esteve online pela última vez.",
        "Visitas: as páginas abertas e de onde a visita veio (link de campanha, site de origem e país), com um código aleatório por aba, sem ligar à sua conta. A origem também fica no pedido, quando há compra.",
      ],
    },
    {
      title: "Para que o site usa",
      items: [
        "Entrar e manter você conectado.",
        "Mostrar a sua identidade na comunidade: no FORMULADOTA o perfil é público.",
        "Convidar você para a party pela Steam e montar a fila e o saldo.",
        "Entregar os serviços comprados e falar com você sobre o pedido, inclusive pelo WhatsApp.",
        "Receber os pagamentos pelo Mercado Pago.",
        "Moderar a comunidade e manter o site seguro.",
        "Cumprir a lei: o registro de acesso da sala de voz é exigido pelo Marco Civil da Internet (art. 15).",
        "Entender de onde vêm as visitas e as vendas.",
      ],
      paragraphs: [
        "As bases da lei para isso são a execução do serviço que você contrata (conta, fila, compras), o cumprimento de obrigação legal (registro de acesso), o interesse legítimo em manter o site seguro e medir as visitas, e o seu consentimento para o nick e a foto na lista de quem quer jogar a liga, que fica gravado com a data e o aviso que você viu.",
      ],
    },
    {
      title: "O que fica público",
      items: [
        "Nome, foto, recado, heróis favoritos, redes sociais, SteamID, medalha, MMR, vitórias e derrotas, e quando você esteve online.",
        "As partidas e o placar de cada uma, e o seu nome e a sua foto na fila da live.",
        "Se você votar Sim na enquete da liga com a sua conta, o seu nick e a sua foto na lista de quem quer jogar, até você tirar o nome.",
        "Banimento e suspensão aparecem no Mural, com o motivo.",
        "O e-mail, o WhatsApp, o saldo e as compras não são públicos: só você e o PPA veem.",
      ],
    },
    {
      title: "Com quem os dados são compartilhados",
      items: [
        "Supabase: banco de dados e login.",
        "Cloudflare: hospedagem do site e transmissão da voz e da tela nas salas. Ela recebe dados técnicos de acesso, como IP e navegador.",
        "Mercado Pago: pagamentos.",
        "Discord: login, o aviso de venda no canal privado do PPA e o bot do servidor.",
        "Steam: vínculo da conta e convite para a party.",
        "OpenDota e STRATZ: estatísticas públicas de Dota.",
        "Resend: envio de e-mails.",
        "Railway: hospedagem dos bots.",
        "Twitch e YouTube: os vídeos da live embutidos nas páginas.",
      ],
      paragraphs: ["Alguns desses serviços guardam dados fora do Brasil. Nenhum dado é vendido."],
    },
    {
      title: "Cookies e dados no navegador",
      items: [
        "Sessão do login (Supabase) e idioma do site (1 ano).",
        "Origem da visita, para saber de onde veio uma compra (30 dias).",
        "Um código do aparelho para votar na enquete sem login (1 ano).",
        "Preferências da tela, como a barra lateral e o menu Jogar.",
        "No navegador ficam também o volume, o microfone e o som que você escolheu.",
        "O site não usa cookie de anúncio. O player da Twitch e o formulário do Mercado Pago podem criar cookies próprios.",
      ],
    },
    {
      title: "Por quanto tempo",
      items: [
        "Conta, perfil e mensagens diretas: enquanto a conta existir.",
        "Pedidos e compras: guardados como comprovante da venda.",
        "Registro de acesso da sala de voz: 6 meses.",
        "Chat e medidas de conexão das salas de voz: 30 dias, menos quando há denúncia em andamento. Canais de texto: enquanto o canal existir.",
        "Denúncias: enquanto a moderação precisar delas.",
      ],
    },
    {
      title: "Seus direitos",
      paragraphs: [
        "Pela LGPD (art. 18), você pode pedir para saber se o site trata os seus dados, ver e corrigir esses dados, pedir a eliminação do que não for necessário ou da sua conta, pedir uma cópia, saber com quem eles são compartilhados e revogar o que depender do seu consentimento. Peça pelo Discord oficial: a resposta vem em até 15 dias. Você também pode reclamar na Autoridade Nacional de Proteção de Dados (ANPD).",
      ],
      link: DISCORD,
    },
    {
      title: "Segurança",
      paragraphs: [
        "O site não tem senha própria: o login é pelo Discord. O banco libera cada linha só para quem pode vê-la, e os dados sensíveis só o servidor lê.",
      ],
    },
    {
      title: "Idade",
      paragraphs: ["O login usa a conta do Discord, que exige no mínimo 13 anos."],
    },
    {
      title: "Mudanças nesta política",
      paragraphs: ["A versão em vigor é a desta página, com a data de atualização no topo."],
    },
  ],
};
