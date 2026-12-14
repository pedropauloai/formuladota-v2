# Conciliação do cartão: comportamento coberto e lacunas

Os testes puros de chargeFrom não consultam o Mercado Pago, não escrevem no banco e não liberam acesso.

| Sinal | Comportamento coberto | O que falta comprovar |
| --- | --- | --- |
| Valor | Quando o detalhe do pagamento e a fatura divergem, prevalece o valor do detalhe. O caso fictício registra R$ 47,00, não os R$ 89,90 da fatura. | Comparar com o contrato aplicável à cobrança, preservando acordos legados; não usar o catálogo atual como valor esperado. |
| Moeda | Moeda diferente de BRL é rejeitada se explícita. Moeda ausente é aceita hoje. | Medir, em homologação isolada, se respostas válidas podem vir sem moeda e qual campo pode confirmá-la. |
| Data | Aprovação tem precedência. Sem datas do provedor, o código usa o horário local de processamento; uma data fornecida mas inválida passa pela função pura. | Distinguir aprovação comprovada de aproximação e verificar coerência com o período contratado e a próxima cobrança. |

O [detalhe do pagamento](https://www.mercadopago.com.br/developers/pt/reference/online-payments/checkout-pro-preferences/get-payment/get) distingue aprovação de criação. Na [fatura](https://www.mercadopago.com.br/developers/pt/reference/online-payments/subscriptions/authorized-payment-search/get), a data de débito indica tentativa. Esses campos não são evidência equivalente. Os testes descrevem o código atual, não uma autorização para bloquear, lançar ou corrigir cobranças reais.
