# CorteCerto: back end

> [!NOTE]
> Ainda não há código aqui. Este arquivo reúne o que o site já espera do back end, para servir de base quando a linguagem e o banco forem escolhidos.

## Dados

| Tabela         | Campos pedidos                                 | O site também usa                                          |
| -------------- | ---------------------------------------------- | ---------------------------------------------------------- |
| `barbeiros`    | nome, especialidade                            | corte de destaque, dia de folga, início do almoço          |
| `servicos`     | nome, duração (minutos), preço                 | frase, imagem da ferramenta                                |
| `produtos`     | nome, medida, preço                            | frase, modo de usar, tipos de fio, foto                    |
| `agendamentos` | cliente, barbeiro, serviço, data e hora, status | telefone, observação                                       |

Os horários disponíveis não precisam de tabela. Eles saem do horário de funcionamento, da folga, do almoço, da duração do serviço e do que já está agendado. As regras de hoje estão em `frontend/src/lib/dados.ts` (valores) e `frontend/src/lib/agenda.ts` (cálculo).

## Rotas

| Rota                                          | Função no site       | Resposta                                          |
| --------------------------------------------- | -------------------- | ------------------------------------------------- |
| `GET /servicos`                               | `listarServicos`     | `Servico[]`                                       |
| `GET /produtos`                               | ainda lê de `dados.ts` | `Produto[]`                                     |
| `GET /barbeiros`                              | `listarBarbeiros`    | `Barbeiro[]`                                      |
| `GET /barbeiros/{id}/horarios?data=&servico=` | `buscarHorarios`     | `{ hora, livre }[]`                               |
| `GET /vagas?servico=&barbeiro=`               | `buscarVagas`        | `{ data: { hora: barbeiro_id } }`, só o que está livre |
| `POST /agendamentos`                          | `criarAgendamento`   | o agendamento criado, ou `409` se houver conflito |
| `GET /agendamentos/{barbeiro_id}?data=`       | `listarAgendamentos` | `Agendamento[]`                                   |
| `PATCH /agendamentos/{id}`                    | `mudarStatus`        | sem corpo                                         |

Os formatos estão em `frontend/src/lib/tipos.ts` e `frontend/src/lib/dados.ts`.

## Regras

- **Conflito é sobreposição, não só hora igual:** um corte de 1h às 14h ocupa também as 14h30. Comparar apenas barbeiro e hora de início deixa passar reserva dupla.
- **Trava:** a checagem de conflito e a gravação ficam na mesma transação. Quem chega depois recebe `409`.
- **O parâmetro `servico` em `/horarios`:** os serviços duram de 15 minutos a 1h30. Um horário só está livre se o serviço inteiro couber antes do próximo cliente, do almoço ou do fechamento.
- **A rota `/vagas`:** o calendário precisa de todos os dias abertos de uma vez. Pedir `/horarios` dia por dia e barbeiro por barbeiro daria mais de 200 consultas. Sem `barbeiro`, a resposta traz uma pessoa livre para cada hora.
- **Produtos separados:** hoje eles chegam como texto no começo de `observacao` ("Separar: 2 Pó modelador (R$ 84)."). Para controlar estoque, crie uma tabela que ligue agendamento, produto e quantidade.
- **Datas:** `inicio` vai no formato `2026-12-28T14:30`, no horário de Brasília.
- **Status:** `confirmado`, `concluido`, `faltou` e `cancelado`. Só o cancelado libera o horário.
- **Acesso:** `GET /agendamentos` mostra nome e telefone de clientes, e `PATCH /agendamentos` altera a agenda. As duas rotas precisam de login. A exceção é o cancelamento feito pelo próprio cliente logo depois de reservar, que precisa de um código só dele.

## Ordem de construção

1. Modelagem do banco
2. Cadastro de barbeiros e serviços
3. Cálculo dos horários livres
4. Rota de agendamento, com a trava de conflito
5. Site consumindo as rotas, em `frontend/src/lib/api.ts`
