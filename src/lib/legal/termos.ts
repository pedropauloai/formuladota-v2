// Termos da compra do FORMULADOTA. Só em português: quem vende está no Brasil e a venda segue o Código de Defesa
// do Consumidor e o decreto do comércio eletrônico (7.962/2013), que pede a identificação de quem vende.

import { BATTLEPASS, formatBrl } from "@/lib/battlepass/config";
import type { LegalDoc } from "./types";

const DISCORD = { href: "https://discord.com/invite/USntaFRS6x", label: "Discord oficial do FORMULADOTA", external: true };

// Preço e bônus do Battlepass saem da configuração (src/lib/battlepass/config.ts); termos.test.ts confere.
const MENSAL = formatBrl(BATTLEPASS.priceCents);
const ANUAL = formatBrl(BATTLEPASS.annualCents);
const VEZES = BATTLEPASS.annualCents / BATTLEPASS.priceCents;
const BONUS = BATTLEPASS.bonusShards.toLocaleString("pt-BR");
const GARANTIA = BATTLEPASS.guaranteeDays;

export const TERMOS: LegalDoc = {
  title: "Termos da compra",
  updatedAt: "02/12/2026",
  sections: [
    {
      title: "Quem vende",
      paragraphs: [
        "Pedro Paulo de Assis Coelho (PPA), CPF 135.652.196-70, responsável pelo FORMULADOTA e pelo site www.formuladota.com.br.",
        "Contato: pelo Discord oficial, para dúvida, pedido de arrependimento ou qualquer problema com a compra.",
      ],
      link: DISCORD,
    },
    {
      title: "O que você compra",
      paragraphs: [
        "Partidas no time do PPA durante a live: você entra na fila da party e joga no time dele quando chega a sua vez. Pacotes de Shards, a moeda do site (seção Shards, abaixo). O Battlepass, a assinatura do site (seção Battlepass, abaixo). Os outros serviços da loja têm o que está incluído descrito na página de cada um.",
      ],
    },
    {
      title: "Preço e pagamento",
      items: [
        "R$ 15 por partida. A partir de 10 partidas no mesmo pedido, cada uma sai por R$ 12 (10 partidas por R$ 120).",
        "Até 20 partidas por pedido.",
        "O pagamento é feito pelo Mercado Pago, com Pix ou cartão. Na fatura do cartão aparece FORMULADOTA.",
        "As partidas entram no seu saldo quando o Mercado Pago confirma o pagamento.",
        "Para comprar, você entra com o Discord e vincula a sua conta da Steam, porque o convite para a party vai pela Steam.",
      ],
    },
    {
      title: "Seu saldo de partidas",
      items: [
        "O saldo não expira.",
        "Cada partida que você joga no time do PPA desconta uma do saldo.",
        "O saldo, o extrato das compras e as partidas jogadas ficam na página da fila, visíveis só para você.",
      ],
    },
    {
      title: "Como funciona a fila",
      items: [
        "Na live, a vez é de quem está há mais tempo sem jogar. Quem nunca jogou vem primeiro.",
        "Depois de cada partida, quem tem saldo cede o lugar para quem está esperando.",
        "Se você for chamado e não estiver lá, o PPA chama o próximo e você continua na fila, sem perder saldo.",
        "As lives não têm data garantida e podem acabar antes da sua vez. O saldo continua valendo para as próximas.",
        "Não há garantia de vitória, de ganho de MMR ou de medalha.",
      ],
    },
    {
      title: "Shards",
      items: [
        "Shards são a moeda do FORMULADOTA: você ganha jogando e pode comprar pacotes na página Planos, pelo Mercado Pago, com Pix ou cartão.",
        "Pacotes: R$ 10 = 1.000 Shards; R$ 25 = 2.750 Shards; R$ 50 = 6.000 Shards. Os Shards entram no seu saldo quando o Mercado Pago confirma o pagamento.",
        "Os Shards se trocam por partida no time do PPA (1.500 Shards, que entram como 1 partida no seu saldo da fila) e por cosméticos da coleção (de 1.000 a 5.000 Shards, pela raridade). A troca não tem volta.",
        "Os Shards não vencem, não se transferem entre contas e não voltam em dinheiro, fora do arrependimento abaixo.",
        "Shards não compram lugar na fila: a vez continua a de quem está há mais tempo sem jogar.",
        "Arrependimento: em até 7 dias depois do pagamento, você desiste de um pacote que não usou e recebe o valor inteiro de volta pelo Mercado Pago, no mesmo meio de pagamento, e os Shards dele saem do seu saldo na mesma hora. O pacote conta como usado se, depois da compra, o seu saldo ficou abaixo dos Shards dele em algum momento. Pacote usado, mesmo em parte, não volta pelo site: fale com o PPA no Discord.",
        "Se o pagamento de um pacote for estornado ou contestado no cartão, os Shards dele que ainda estiverem no seu saldo saem do saldo.",
      ],
    },
    {
      title: "Battlepass",
      items: [
        `O Battlepass é a assinatura do site, na página Planos: ${MENSAL} por mês ou ${ANUAL} por ano. O anual custa ${VEZES} vezes o mensal.`,
        `O que vem: a análise das suas partidas (as ranked importadas da sua conta e as partidas da liga, com o Relatório FORMULADOTA de cada partida, montado automaticamente por regras); ${BONUS} Shards a cada 30 dias pagos; uma análise ao vivo na live do PPA por período de 30 dias, a pedido; e o selo Battlepass ao lado do seu nome.`,
        "Shards do Battlepass: um crédito no começo de cada período de 30 dias pago (no anual, 12 créditos no ano). Pagamento devolvido não dá mais créditos.",
        "Análise ao vivo: você escolhe uma partida sua em Minhas partidas, e o pedido fica na fila até uma live do PPA, que faz a análise ou recusa o pedido com o motivo. Com um pedido na fila, não dá para abrir outro. A recusa não gasta o direito do período.",
        `Os Shards do Battlepass e a análise ao vivo começam no ${GARANTIA + 1}º dia de cada assinatura nova, quando acaba a garantia.`,
        "No cartão, a assinatura renova sozinha: todo mês no plano mensal e a cada 12 meses no anual. Você cancela a renovação quando quiser, na página Planos, e o acesso continua até o fim do período já pago.",
        "No Pix, cada pagamento libera 30 dias (mensal) ou 1 ano (anual), sem renovação automática, e soma ao período que ainda estiver valendo.",
        `Garantia de ${GARANTIA} dias: em até ${GARANTIA} dias depois do pagamento que começou a assinatura, você pede o dinheiro de volta na página Planos e recebe o valor inteiro pago nesse prazo, pelo Mercado Pago. O acesso termina na hora do pedido.`,
        "A garantia vale a cada nova assinatura, e não nas renovações. Assinatura nova é a primeira, ou a que você faz quando o Battlepass anterior já acabou (venceu, foi cancelado e o período pago terminou, ou foi devolvido pela garantia). A renovação do cartão e o Pix pago com o Battlepass ainda valendo continuam a mesma assinatura.",
        "A assinatura no cartão segue o preço da contratação. Qualquer mudança de preço é avisada antes.",
        "Não há garantia de vitória nem de ganho de MMR.",
      ],
    },
    {
      title: "Arrependimento e reembolso",
      items: [
        "Você pode desistir da compra em até 7 dias depois do pagamento, como garante o art. 49 do Código de Defesa do Consumidor. O valor das partidas ainda não jogadas volta pelo Mercado Pago, no mesmo meio de pagamento.",
        "Nos outros serviços da loja, o mesmo prazo de 7 dias vale para o que ainda não foi prestado.",
        "Depois desses 7 dias não há reembolso do saldo, que não expira e continua valendo.",
        "Se o pagamento for estornado ou contestado no cartão, as partidas desse pedido saem do saldo.",
      ],
    },
    {
      title: "Conduta",
      paragraphs: ["Nas partidas e na live vale o Código de Conduta do FORMULADOTA."],
      link: { href: "/codigo-de-conduta", label: "Código de Conduta" },
    },
    {
      title: "Seus dados",
      paragraphs: ["O que o site guarda sobre você e para quê está na política de privacidade."],
      link: { href: "/privacidade", label: "Política de privacidade" },
    },
    {
      title: "Mudanças nestes termos",
      paragraphs: ["A versão em vigor é a desta página, com a data de atualização no topo. Cada compra segue os termos da data em que foi paga."],
    },
  ],
};
