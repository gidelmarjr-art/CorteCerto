# CorteCerto: backend

O servidor da barbearia. Ele guarda os cadastros, calcula os horários livres e aceita as reservas, sem nunca colocar **dois clientes na mesma cadeira**. A visão geral do projeto está no [README da raiz](../README.md).

![Lista de rotas do servidor, com um botão para testar cada uma](../docs/rotas.webp)

**Neste arquivo:** [O que o servidor faz](#o-que-o-servidor-faz) · [Como rodar](#como-rodar) · [As rotas](#as-rotas) · [Regras da agenda](#regras-da-agenda) · [Como a pasta é organizada](#como-a-pasta-é-organizada) · [Como funciona por dentro](#como-funciona-por-dentro) · [Publicação](#publicação)

## O que o servidor faz

- **Horários livres:** calcula as vagas de cada barbeiro pelo expediente, almoço, folga, feriados e clientes já marcados.
- **Reservas:** confere tudo de novo antes de gravar e devolve um código, que permite ao cliente cancelar.
- **Painel:** só o dono, com login, vê nomes e telefones e muda o cadastro.
- **Fotos:** recebe JPG, PNG ou WebP de até 2 MB e guarda no banco.
- **Limites de uso:** segura quem tenta senhas ou reservas demais.
- **Lista de rotas:** em `/docs`, no seu computador, com um botão para testar cada uma.

## Como rodar

É preciso ter o [Node.js 24](https://nodejs.org) e o [Docker](https://www.docker.com) aberto. Dentro desta pasta:

```bash
npm install
cp .env.example .env
npm run preparar
npm run dev
```

Antes do `preparar`, escreva em `DONO_SENHA`, no `.env`, a senha do painel, com 10 caracteres ou mais. O servidor abre em `http://localhost:3333`, e a lista de rotas, em `http://localhost:3333/docs`.

### Comandos

| Comando             | Para que serve                                                                  |
| ------------------- | ------------------------------------------------------------------------------- |
| `npm run preparar`  | Sobe o banco, cria as tabelas, grava os dados iniciais e o login do painel      |
| `npm run dev`       | Liga o servidor e reinicia a cada mudança                                       |
| `npm run exemplos`  | Enche a agenda com clientes inventados. `npm run exemplos -- limpar` tira todos |
| `npm run teste`     | Testa as regras e as rotas, em um banco separado                                |
| `npm run tipos`     | Confere os tipos do TypeScript                                                  |
| `npm start`         | Liga o servidor em produção, fora da Vercel                                     |
| `npm run publicar`  | Prepara o banco da internet e escreve as variáveis da hospedagem                |
| `npm run estrutura` | Só cria ou atualiza as tabelas. A Vercel roda este a cada publicação            |

O `preparar` pode rodar de novo quando quiser, porque não desfaz mudanças no cadastro. Para trocar a senha do painel, mude o `.env` e rode-o outra vez.

## As rotas

### Abertas a todos

| Rota                                          | Resposta                                                    |
| --------------------------------------------- | ----------------------------------------------------------- |
| `GET /servicos`, `/barbeiros` e `/produtos`   | As listas do site                                           |
| `GET /funcionamento`                          | Horário da casa, dias fechados e regras de reserva          |
| `GET /vagas?servico=&barbeiro=`               | Tudo o que está livre no período aberto                     |
| `GET /barbeiros/{id}/horarios?data=&servico=` | Os horários de um dia, livres e ocupados                    |
| `POST /agendamentos`                          | A reserva e o código para cancelar, ou `409` se já ocuparam |
| `POST /agendamentos/{id}/cancelar`            | Cancela, com o código recebido na reserva                   |
| `GET /fotos/{id}`                             | Uma foto enviada pelo painel                                |
| `GET /saude`                                  | `{ "ok": true }`, para saber se o servidor está no ar       |

### Só para o dono

| Rota                                                         | O que faz                                              |
| ------------------------------------------------------------ | ------------------------------------------------------ |
| `POST`, `GET` e `DELETE /sessao`                             | Entrar, conferir o login e sair                        |
| `GET /cadastro`                                              | Tudo de uma vez, com o que está fora do site           |
| `POST`, `PATCH` e `DELETE` em serviços, barbeiros e produtos | Criar, mudar e tirar do site                           |
| `PUT /servicos/ordem`, e nas outras duas                     | Mudar a ordem no site                                  |
| `POST /fotos`                                                | Enviar uma foto                                        |
| `PUT /funcionamento`                                         | Mudar o horário da semana e as regras                  |
| `POST /dias-fechados` e `DELETE /dias-fechados/{data}`       | Fechar ou reabrir um dia, ou um período de até 90 dias |
| `GET /agendamentos/{barbeiro_id}?data=`                      | A agenda do dia, com nome e telefone                   |
| `PATCH /agendamentos/{id}`                                   | Concluir, marcar falta, cancelar ou voltar atrás       |
| `GET /agendamentos/fora-do-horario`                          | Quem marcou em um horário que deixou de atender        |

Todo erro vem no mesmo formato, com uma mensagem pronta para mostrar: `{ "erro": "mensagem" }`.

## Regras da agenda

- **O serviço precisa caber inteiro.** Um horário só está livre se terminar antes do próximo cliente, do almoço e do fechamento.
- **Conflito é cruzar, não só começar junto.** Um corte de 1h às 14h ocupa também as 14h30.
- **Preço e duração ficam na reserva.** Mudar a tabela não altera o que já foi marcado nem o total dos dias passados.
- **Mudar o horário não cancela ninguém.** Quem já tinha marcado continua na agenda, e o painel avisa o dono.
- **Tirar não apaga.** O item some do site e continua no histórico.
- **Barbeiro com cliente marcado não sai.** Antes é preciso concluir ou cancelar os horários dele.
- **Tudo no horário de Brasília,** esteja o servidor onde estiver.

As regras de reserva mudam no painel, na tela Horários. Os valores iniciais são estes:

| Regra                             | Valor inicial |
| --------------------------------- | ------------- |
| Um horário a cada                 | 30 minutos    |
| Agenda aberta para os próximos    | 60 dias       |
| Antecedência mínima para reservar | 20 minutos    |

## Como a pasta é organizada

```text
index.ts                 Entrada da Vercel: uma função que atende cada pedido
vercel.json              Região e comando de publicação
compose.yaml             O banco do computador, no Docker
src/
  servidor.ts            Liga tudo e abre a porta, fora da Vercel
  aplicacao.ts           Monta as rotas, os erros e os limites
  agenda.ts              O cálculo dos horários livres
  esquemas.ts            O formato de tudo o que entra e sai
  limites.ts             Limites de tentativas e a chave do site
  senha.ts               Proteção da senha e dos códigos
  rotas/                 Agenda, agendamentos, cadastros, fotos e sessão
  tarefas/               O que os comandos preparar, exemplos e publicar fazem
banco/
  001-estrutura.sql      As tabelas
  002-fotos-e-folga.sql  Fotos do painel e barbeiro sem folga fixa
  003-publicacao.sql     Contagem dos limites e permissões no Supabase
  catalogo.json          Dados iniciais, gravados só em banco vazio
testes/                  Regras da agenda, rotas e a entrada da Vercel
```

### Tecnologias

| Tecnologia    | Para que serve aqui                                                  |
| ------------- | -------------------------------------------------------------------- |
| Node.js 24    | Roda o TypeScript direto, sem gerar arquivos                         |
| Fastify 5     | Rotas, cookies, limites e a página `/docs`                           |
| TypeBox       | Um formato só para conferir pedidos, tipar o código e montar `/docs` |
| PostgreSQL 17 | Banco, no Docker durante o desenvolvimento e no Supabase na internet |
| TypeScript 7  | Tipos que apontam erros antes de publicar                            |

## Como funciona por dentro

- **Uma conta só:** `src/agenda.ts` serve para mostrar os horários e para aceitar uma reserva, então as duas coisas seguem a mesma regra.
- **Fila por barbeiro:** quem reserva com a mesma pessoa espera a vez dentro de uma transação. O segundo já encontra a agenda atualizada.
- **Trava no banco:** a restrição `cadeira_ocupada` faz o PostgreSQL recusar dois atendimentos que se cruzam, mesmo em algo gravado direto nele.
- **Tabelas:** para mudar, crie o próximo arquivo em `banco/`, como `004-o-que-muda.sql`. O servidor aplica os que faltam quando sobe, e na Vercel isso acontece ao publicar. Um arquivo já aplicado não muda mais.
- **Fotos no banco:** assim a hospedagem não precisa guardar arquivos. As que ninguém usa somem depois de 7 dias.

### Segurança

- **Senha e sessão:** a senha é guardada só como resumo (scrypt). A sessão dura 7 dias e fica em um cookie que os scripts da página não leem.
- **Limites:** 5 tentativas de login por minuto e 20 reservas a cada 10 minutos por visitante. A contagem fica no banco, porque a hospedagem pode ligar várias cópias do servidor.
- **Chave do site:** o site manda `CHAVE_DO_SITE` em cada pedido e informa quem pediu. Sem ela, o servidor não acredita nessa informação.
- **Banco:** a conexão na internet é cifrada, com o certificado conferido. As tabelas não aparecem na API que o Supabase cria sozinho.

## Publicação

O passo a passo, com Supabase e Vercel, está em [docs/publicar.md](../docs/publicar.md). O comando `npm run publicar` escreve as três variáveis em `.env.vercel`:

| Variável            | O que é                                                                         |
| ------------------- | ------------------------------------------------------------------------------- |
| `DATABASE_URL`      | Endereço do banco. No Supabase, o "Transaction pooler"                          |
| `BANCO_CERTIFICADO` | Certificado do Supabase em uma linha. Bancos com certificado comum não precisam |
| `CHAVE_DO_SITE`     | Segredo igual ao do site. Em produção, sem ela o servidor não sobe              |

Os arquivos `.env` têm senhas e ficam só no computador. O Git já ignora todos, menos o `.env.example`.
