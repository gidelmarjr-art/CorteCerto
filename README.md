# CorteCerto

Site de uma barbearia com hora marcada. O cliente vê a agenda de verdade de cada barbeiro, escolhe o serviço e **reserva a cadeira em menos de um minuto**. A barbearia acompanha o dia e muda preços, equipe e horários em um painel próprio.

![Abertura do site: Corte Certo em letras grandes, com um poste de barbeiro no lugar da haste de cada T](docs/abertura.webp)

**Veja no ar:** [corte-certo-sand.vercel.app](https://corte-certo-sand.vercel.app). O conteúdo ainda é de amostra.

**Neste arquivo:** [O que o site faz](#o-que-o-site-faz) · [As páginas](#as-páginas) · [Como o projeto é organizado](#como-o-projeto-é-organizado) · [Como rodar](#como-rodar) · [Como funciona por dentro](#como-funciona-por-dentro) · [Antes de abrir para clientes](#antes-de-abrir-para-clientes)

## O que o site faz

- **Entrada animada:** uma tesoura corta a cortina azul de baixo para cima, e o nome aparece com os postes girando.
- **Rolagem que abre a página:** CORTE sai para a esquerda, CERTO sai para a direita, e atrás surge um relógio com a hora de Brasília.
- **Agenda aberta:** os horários livres de cada barbeiro nos próximos dias, com a próxima vaga já na abertura.
- **Reserva sem conflito:** o servidor nunca aceita dois clientes na mesma cadeira. Se alguém reservar antes, o site avisa e mantém o que já foi preenchido.
- **Linha de produtos:** o cliente filtra pelo tipo de fio, separa no site e paga na barbearia.
- **Painel da barbearia:** a agenda do dia, o total recebido e o cadastro de serviços, barbeiros, produtos, fotos, horários e feriados.
- **Mudança na hora:** o que o dono salva no painel aparece no site em seguida.

![Animação: a tesoura corta a cortina, o nome aparece e, na rolagem, as metades se afastam e mostram o relógio](docs/animacao.webp)

## As páginas

### Página inicial (`/`)

#### Agenda

Os horários vêm do servidor e são atualizados a cada 30 segundos. Tocar em um deles abre a reserva com o barbeiro, o dia e a hora já escolhidos.

![Agenda de sábado, com os horários livres de Rafa e Téo e os ocupados riscados](docs/agenda.webp)

#### Do preço à cadeira

| Serviços, com preço e duração                                       | Barbeiros e o corte de cada um                                              |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| ![Lista de serviços, com o degradê em destaque](docs/servicos.webp) | ![Rafa e Téo, cada um com um busto que mostra o corte](docs/barbeiros.webp) |
| **O favorito de cada barbeiro**                                     | **A casa e a higiene**                                                      |
| ![Quatro produtos da linha sobre fundo azul](docs/favoritos.webp)   | ![Vidro azul com tesouras e pente, ao lado dos cuidados](docs/casa.webp)    |
| **Endereço e horários**                                             | **Dúvidas**                                                                 |
| ![Endereço ao lado da tabela de horários da semana](docs/onde.webp) | ![Perguntas frequentes ao lado de um pente](docs/duvidas.webp)              |

A página termina com um convite para agendar e o rodapé, com contato e horários.

### Agendamento (`/agendar`)

O cliente escolhe o serviço, o barbeiro (ou quem estiver livre), o dia e a hora, e deixa nome e telefone. O calendário mostra a primeira vaga de cada dia, e a barra de baixo resume a reserva. Depois de confirmar, ele pode salvar o horário no calendário do aparelho ou cancelar.

![Calendário de janeiro, com o dia 8 escolhido, os horários livres ao lado e o resumo da reserva embaixo](docs/agendar.webp)

### Produtos (`/produtos`)

| A linha da casa                                         | Os produtos, com o tipo de fio no filtro                        |
| ------------------------------------------------------- | --------------------------------------------------------------- |
| ![Os oito produtos da marca juntos](docs/produtos.webp) | ![Quatro produtos com preço e o botão Separar](docs/linha.webp) |

Nada é cobrado no site. O que foi separado segue junto com o agendamento ou em uma mensagem pronta no WhatsApp.

### Painel (`/painel`)

A entrada é só com o login do dono. As fotos abaixo usam clientes inventados.

| A agenda do dia                                                                      | O cadastro de produtos                                                       |
| ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| ![Agenda dividida por barbeiro, com um atendimento aberto ao lado](docs/painel.webp) | ![Lista de produtos e o formulário com a prévia do site](docs/cadastro.webp) |

| Tela      | O que dá para fazer                                                             |
| --------- | ------------------------------------------------------------------------------- |
| Agenda    | Ver o dia, concluir, marcar falta, cancelar e marcar um novo cliente            |
| Serviços  | Mudar nome, preço, duração e ordem                                              |
| Barbeiros | Mudar especialidade, folga, almoço, corte em destaque e foto                    |
| Produtos  | Mudar preço, medida, tipos de fio e foto, com prévia do computador e do celular |
| Horários  | Mudar o horário da semana, fechar feriados e definir quantos dias ficam abertos |

### No celular

O site tem uma composição própria para telas de até 900 px de largura.

![Abertura, calendário, barbeiro e produto favorito no celular](docs/celular.webp)

### Como um horário fica livre

Um horário só aparece se o serviço inteiro couber nele, antes do próximo cliente, do almoço e do fechamento. Por isso a lista muda conforme o serviço.

Exemplo, um degradê de 45 minutos com Rafa no dia da foto do calendário. O almoço é das 12h às 13h:

| Começo | Terminaria | Situação                                 |
| ------ | ---------- | ---------------------------------------- |
| 11h    | 11h45      | **Livre**                                |
| 11h30  | 12h15      | Não aparece, porque entraria no almoço   |
| 13h    | 13h45      | Não aparece, já há um cliente às 13h     |
| 18h    | 18h45      | **Livre**                                |
| 18h30  | 19h15      | Não aparece, porque há um cliente às 19h |

## Como o projeto é organizado

```text
frontend/         O site e o painel, em Next.js
  src/app/        Rotas: página inicial, /agendar, /produtos e /painel
  src/components/ Seções, agendamento, vitrine e telas do painel, um por arquivo
  src/lib/        Textos fixos, chamadas ao servidor, datas e sacola
  estudio/        Modelos 3D das imagens do site
backend/          O servidor, em Node.js
  src/rotas/      Agenda, reservas, cadastros, fotos e login
  src/agenda.ts   O cálculo dos horários livres
  banco/          As tabelas e os dados iniciais
  testes/         Testes das regras e das rotas
docs/             Guia de publicação e fotos deste README
```

Cada parte tem o próprio README, com os comandos e os detalhes: [frontend](frontend/README.md) e [backend](backend/README.md).

### Tecnologias

| Tecnologia             | Para que serve aqui                                        |
| ---------------------- | ---------------------------------------------------------- |
| Next.js 16 e React 19  | Páginas do site e telas do painel                          |
| Tailwind CSS 4         | Estilos, com as cores e as fontes da marca                 |
| Motion 15              | Entradas dos textos e das imagens                          |
| Node.js 24 e Fastify 5 | Servidor com as rotas e as regras de horário               |
| PostgreSQL 17          | Banco com cadastros, reservas e fotos                      |
| TypeScript 7           | Tipos que apontam erros antes de publicar, nas duas partes |
| Vercel e Supabase      | Hospedagem do site, do servidor e do banco                 |

## Como funciona por dentro

- **Abertura:** `Abertura.tsx`, em `frontend/src/components/secoes`, calcula a cortina, as letras e as metades a cada quadro, pelo tempo na entrada e pela rolagem depois.
- **Horários livres:** a mesma conta, em `backend/src/agenda.ts`, serve para mostrar os horários e para aceitar uma reserva.
- **Conflito:** são duas proteções. Quem reserva com o mesmo barbeiro entra em fila, e o próprio banco recusa dois atendimentos que se cruzam.
- **Preço da época:** cada reserva guarda o preço e a duração do dia em que foi feita. Mudar a tabela não altera o que já foi marcado.
- **Conversa entre as partes:** o navegador só fala com o site, que repassa os pedidos ao servidor. Assim, o login do painel fica em um cookie que os scripts da página não leem.
- **Imagens:** as ferramentas, os bustos, o relógio e os produtos foram modelados em 3D para este site, em `frontend/estudio`.
- **Acessibilidade:** quem prefere menos movimento no aparelho vê o site sem a entrada e sem a rolagem presa. O site também funciona pelo teclado.
