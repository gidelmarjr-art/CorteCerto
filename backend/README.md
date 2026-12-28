# CorteCerto: back end

As rotas e o banco da barbearia: cadastros, horários livres, reservas e o acesso do dono. A visão geral do projeto está no [README da raiz](../README.md).

## Rodar

É preciso ter o [Node.js 24](https://nodejs.org) ou mais novo e o [Docker](https://www.docker.com) aberto. Dentro desta pasta:

```bash
npm install
cp .env.example .env
npm run preparar
npm run dev
```

Antes do `preparar`, escreva em `DONO_SENHA`, no `.env`, a senha do painel. O servidor abre em `http://localhost:3333`, e `http://localhost:3333/docs` lista todas as rotas, com um botão para testar cada uma.

| Comando             | Uso                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------- |
| `npm run preparar`  | Sobe o banco, cria as tabelas, grava os dados iniciais e o login do painel            |
| `npm run dev`       | Desenvolvimento, na porta 3333                                                        |
| `npm run exemplos`  | Enche a agenda com clientes inventados. `npm run exemplos -- limpar` tira todos       |
| `npm run teste`     | Testes das regras e das rotas, num banco separado                                     |
| `npm run tipos`     | Confere os tipos do TypeScript                                                        |
| `npm start`         | Produção                                                                              |

O `preparar` pode rodar de novo quando quiser: ele não desfaz mudanças no cadastro. Para trocar a senha do painel, mude o `.env` e rode-o outra vez.

## Tecnologias

| Ferramenta                                                                  | Uso                                                        |
| --------------------------------------------------------------------------- | ---------------------------------------------------------- |
| [Fastify 5](https://fastify.dev) e [TypeScript](https://www.typescriptlang.org) | Rotas. O Node 24 roda o TypeScript direto, sem gerar arquivos |
| [PostgreSQL 17](https://www.postgresql.org)                                 | Banco, no Docker durante o desenvolvimento                 |
| [TypeBox](https://github.com/sinclairzx81/typebox)                          | Um formato só para conferir pedidos, tipar o código e montar `/docs` |

## Estrutura

```text
banco/
  001-estrutura.sql   as tabelas
  002-fotos-e-folga.sql  fotos enviadas pelo painel e barbeiro sem folga fixa
  catalogo.json       dados iniciais, gravados só em banco vazio
src/
  servidor.ts         liga tudo e abre a porta
  app.ts              monta as rotas, os erros e os limites
  agenda.ts           o cálculo dos horários livres
  esquemas.ts         o formato de tudo o que entra e sai
  rotas/              cadastros, fotos, agenda, agendamentos e sessão
  tarefas/            o que os comandos preparar e exemplos fazem
testes/
```

Para mudar as tabelas, crie o próximo arquivo em `banco/`, como `003-o-que-muda.sql`. O servidor aplica os que faltam quando sobe. Um arquivo já aplicado não muda mais.

## Rotas

| Rota                                          | Quem usa | Resposta                                                  |
| --------------------------------------------- | -------- | --------------------------------------------------------- |
| `GET /servicos`, `/barbeiros`, `/produtos`    | Todos    | As listas do site                                         |
| `POST`, `PATCH` e `DELETE` nas mesmas rotas   | Dono     | Criar, mudar e tirar                                      |
| `PUT /servicos/ordem` (e nas outras duas)     | Dono     | Mudar a ordem no site                                     |
| `GET /cadastro`                               | Dono     | Tudo de uma vez, com o que está fora do site              |
| `POST /fotos` e `GET /fotos/{id}`             | Dono envia, todos veem | JPG, PNG ou WebP de até 2 MB                |
| `GET /funcionamento`                          | Todos    | Horário da casa, dias fechados e regras de reserva        |
| `PUT /funcionamento`                          | Dono     | Mudar o horário da semana e as regras                     |
| `POST /dias-fechados` e `DELETE /dias-fechados/{data}` | Dono | Fechar ou reabrir um dia ou período de até 90 dias  |
| `GET /barbeiros/{id}/horarios?data=&servico=` | Todos    | `{ hora, livre }[]`                                       |
| `GET /vagas?servico=&barbeiro=`               | Todos    | Tudo o que está livre no período aberto                   |
| `POST /agendamentos`                          | Todos    | A reserva e o código para cancelar, ou `409` se já ocuparam |
| `POST /agendamentos/{id}/cancelar`            | Cliente  | Cancela com o código recebido na reserva                  |
| `GET /agendamentos/{barbeiro_id}?data=`       | Dono     | A agenda do dia, com nome e telefone                      |
| `PATCH /agendamentos/{id}`                    | Dono     | Concluir, marcar falta, cancelar ou voltar atrás          |
| `GET /agendamentos/fora-do-horario`           | Dono     | Quem marcou num horário que deixou de atender             |
| `POST`, `GET` e `DELETE /sessao`              | Dono     | Entrar, conferir e sair                                   |

Todo erro vem como `{ "erro": "mensagem para mostrar" }`.

## Regras

- **Dois clientes nunca ficam na mesma cadeira.** São duas proteções. Quem reserva com o mesmo barbeiro entra em fila, dentro de uma transação, e o segundo já encontra a agenda atualizada. Além disso, a restrição `cadeira_ocupada` faz o PostgreSQL recusar qualquer sobreposição, mesmo em algo gravado direto no banco.
- **Conflito é sobreposição, não só hora igual.** Um corte de 1h às 14h ocupa também as 14h30.
- **Um horário só está livre se o serviço inteiro couber** antes do próximo cliente, do almoço e do fechamento.
- **Preço e duração ficam guardados na reserva.** Mudar a tabela de preços não muda o que já foi marcado nem o total dos dias passados.
- **Tirar não apaga.** O item some do site e continua no histórico. Um barbeiro com horário marcado só sai depois que esses horários forem cancelados ou concluídos. O último de cada lista, o serviço do corte de um barbeiro e o produto favorito de alguém também não saem.
- **Mudar o horário não cancela ninguém.** Quem já tinha marcado continua na agenda, e o painel avisa até o dono cancelar ou voltar atrás.
- **As fotos ficam no banco**, para a hospedagem não precisar guardar arquivos. As que ninguém usa somem depois de 7 dias.
- **Tudo no horário de Brasília**, esteja o servidor onde estiver.

## Segurança

- A senha é guardada só como resumo (scrypt), e a sessão fica num cookie que scripts da página não leem. Ela dura 7 dias.
- São 5 tentativas de login por minuto e 20 reservas a cada 10 minutos por endereço.
- As tabelas têm a proteção por linha ligada e sem permissões. Assim, a API que o Supabase cria sozinho não mostra nada delas.

## Publicar

Ainda não foi feito nem testado fora do computador. O caminho previsto:

1. Crie um projeto no Supabase e copie o endereço de conexão do banco para `DATABASE_URL`.
2. Rode `node --env-file=.env src/tarefas/preparar.ts` com esse endereço e uma senha nova em `DONO_SENHA`. O `npm run preparar` também sobe o banco do Docker, que aqui não é preciso.
3. Publique esta pasta numa hospedagem de Node, com `npm start`, `NODE_ENV=production` e `DATABASE_URL`.
4. Preencha `PROXIES` com os endereços que repassam os pedidos nessa hospedagem. Sem isso, os limites contam todos os visitantes como um só.
5. No site, defina `API_URL` com o endereço do servidor e publique de novo.
