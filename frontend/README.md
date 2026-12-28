# CorteCerto: frontend

O site da barbearia: página inicial, agendamento, produtos e painel. É a parte que o cliente e o dono veem, e busca tudo no [servidor](../backend/README.md). A visão geral do projeto está no [README da raiz](../README.md).

![Animação: a tesoura corta a cortina, o nome aparece e, na rolagem, as metades se afastam e mostram o relógio](../docs/animacao.webp)

**Neste arquivo:** [As telas](#as-telas) · [Como rodar](#como-rodar) · [Como mudar o conteúdo](#como-mudar-o-conteúdo) · [Como a pasta é organizada](#como-a-pasta-é-organizada) · [Como funciona por dentro](#como-funciona-por-dentro) · [Imagens em 3D](#imagens-em-3d) · [Publicação](#publicação)

## As telas

| Endereço            | O que mostra                                                                 |
| ------------------- | ---------------------------------------------------------------------------- |
| `/`                 | Abertura, serviços, agenda, barbeiros, favoritos, a casa, endereço e dúvidas |
| `/agendar`          | Serviço, barbeiro, calendário do mês, contato e confirmação                  |
| `/produtos`         | A linha da casa, com filtro por tipo de fio                                  |
| `/painel`           | Login do dono e agenda do dia                                                |
| `/painel/servicos`  | Nome, preço, duração e ordem dos serviços                                    |
| `/painel/barbeiros` | Equipe, folgas, almoço, corte em destaque e produto favorito                 |
| `/painel/produtos`  | Preço, medida, tipos de fio e foto, com prévia do site                       |
| `/painel/horarios`  | Horário da semana, feriados e regras de reserva                              |

Até 900 px de largura, o site muda para uma composição de celular: os produtos passam um por vez, e o calendário troca os textos por pontos.

![Abertura, calendário, barbeiro e produto favorito no celular](../docs/celular.webp)

## Como rodar

O [servidor](../backend/README.md#como-rodar) precisa estar ligado antes. Depois, dentro desta pasta:

```bash
npm install
npm run dev
```

O site abre em `http://localhost:3000`, e o painel, em `http://localhost:3000/painel`.

| Comando         | Para que serve                                          |
| --------------- | ------------------------------------------------------- |
| `npm run dev`   | Liga o site e atualiza a cada mudança                   |
| `npm run build` | Gera a versão de produção, também com o servidor ligado |
| `npm start`     | Abre a versão de produção                               |
| `npm run tipos` | Confere os tipos do TypeScript                          |

## Como mudar o conteúdo

| O que mudar                                                       | Onde                                          |
| ----------------------------------------------------------------- | --------------------------------------------- |
| Serviços, preços, barbeiros, produtos, fotos, horários e feriados | No painel, sem mexer no código                |
| Telefone, WhatsApp, Instagram, endereço e dúvidas                 | `src/lib/dados.ts`                            |
| Títulos e textos de cada parte da página                          | `src/components/secoes`, um arquivo por seção |
| Cores, tamanhos de texto e espaços                                | `src/app/globals.css`                         |
| Foto do alto de `/produtos`                                       | `public/img/linha.webp`                       |

## Como a pasta é organizada

```text
src/
  app/              Rotas, com as cores e os estilos em globals.css
  components/
    layout/         Cabeçalho e rodapé
    secoes/         Uma seção da página inicial por arquivo
    agendar/        Formulário, calendário e confirmação
    produtos/       Vitrine, carrossel do celular e sacola
    painel/         Login, agenda do dia e telas de cadastro
    ui/             Peças menores: poste, relógio, marca e movimento
  lib/
    dados.ts        Textos fixos: contatos, tipos de fio e dúvidas
    cadastro.ts     Serviços, barbeiros, produtos e horários, lidos no servidor
    api.ts          Agenda, reservas e login, chamados pelo navegador
    acoes.ts        Atualiza o site assim que o dono salva
    tempo.ts        Datas e horas, sempre no horário de Brasília
    sacola.ts       Produtos separados, guardados no navegador
  proxy.ts          Repassa ao servidor o que chega em /api
public/img/         Imagens prontas para o site
estudio/            Modelos 3D das imagens, que não vão para produção
```

### Tecnologias

| Tecnologia            | Para que serve aqui                        |
| --------------------- | ------------------------------------------ |
| Next.js 16 e React 19 | Páginas prontas, atualizadas a cada minuto |
| TypeScript 7          | Tipos que apontam erros antes de publicar  |
| Tailwind CSS 4        | Estilos, com as cores e as fontes da marca |
| Motion 15             | Entradas dos textos e das imagens          |
| Three.js              | Modelos 3D, só na pasta `estudio`          |

## Como funciona por dentro

### Abertura

- **Entrada:** dura 2,5 segundos. Os tempos são as constantes no alto de `src/components/secoes/Abertura.tsx`. Rolar, tocar ou teclar acelera a cena.
- **Rolagem:** a tela fica presa enquanto as duas metades saem. O comprimento é a `height` de `.abertura`, em `globals.css`.
- **Postes:** `Poste.tsx`, em `src/components/ui`, gira devagar, acelera ao descer a página e inverte ao subir.
- **Relógio:** `Relogio.tsx`, na mesma pasta, marca a hora de Brasília, com o pente nos minutos e o pincel nas horas.
- **Menos movimento:** quem prefere assim no aparelho vê os postes parados, sem a entrada e sem a rolagem presa.

### Dados e reservas

- **Cadastro:** `src/app/layout.tsx` lê tudo de uma vez, e as telas usam `useCadastro()`. O que é salvo no painel aparece na hora.
- **Agenda:** é consultada de novo a cada 30 segundos e quando a pessoa volta para a aba.
- **Conversa com o servidor:** o navegador chama `/api`, e `src/proxy.ts` repassa. Como o endereço é o mesmo do site, o login do painel fica em um cookie protegido.
- **Horário já ocupado:** quando o servidor responde `409`, a tela avisa, atualiza a lista e mantém o que foi preenchido.
- **Sacola:** nada é cobrado no site. Os produtos separados ficam no navegador e seguem com o agendamento ou pelo WhatsApp.

### Painel

- **Salvar:** o que foi digitado fica guardado até a pessoa salvar ou descartar, mesmo que ela troque de tela.
- **Tirar do site:** o item vai para o grupo "Fora do site" e pode voltar. Nada é apagado.
- **Fotos:** são reduzidas no aparelho antes de subir. Com o fundo transparente, a foto aparece recortada.
- **Feriados:** a tela Horários lista os nacionais dos próximos 12 meses. A casa abre em todos, menos nos que o dono fechar.
- **Cliente sem atendimento:** se uma mudança de horário atingir quem já marcou, um aviso fica no alto do painel até o dono resolver.

## Imagens em 3D

As ferramentas, os bustos, o relógio, as mechas e os produtos foram modelados em código para este site.

![Tesoura, máquina, navalha, pincel, pente, pomada e os quatro bustos com os cortes](../docs/pecas.webp)

Para gerar de novo é preciso ter o Google Chrome:

```bash
cd estudio
npm install
node render.mjs maquina,pente 1500 200 50
node exportar.cjs
```

O `render.mjs` recebe os itens, a largura, as amostras e o limite de segundos por item. Quanto mais amostras, mais limpa a imagem. As medidas usadas em cada grupo:

| Imagens                    | Itens                                 | Medidas        | Passo seguinte      |
| -------------------------- | ------------------------------------- | -------------- | ------------------- |
| Bustos                     | `rafa,teo,duda,nando`                 | `1000 400 300` | `node exportar.cjs` |
| Poste                      | `poste,poste-claro`                   | `480 260 42`   | `node poste.cjs`    |
| Favoritos e linha completa | `favoritos,linha`                     | `1680 320 140` | `node limpar.cjs`   |
| Produtos com fundo         | Nome do produto, como `shampoo`       | `880 400 72`   | `node limpar.cjs`   |
| Produtos recortados        | `solo-` e o nome, como `solo-shampoo` | `720 300 42`   | `node limpar.cjs`   |
| Mechas                     | `fio-` e o tipo, como `fio-liso`      | `420 400 45`   | `node limpar.cjs`   |

Se a abertura mudar, `node compartilhar.mjs http://localhost:3000/` refaz a imagem que aparece quando o link é enviado.

## Publicação

O passo a passo está em [docs/publicar.md](../docs/publicar.md). No computador nenhuma variável é necessária. Na Vercel são duas, e mudar o valor pede uma nova publicação:

| Variável        | O que é                      |
| --------------- | ---------------------------- |
| `API_URL`       | Endereço do servidor         |
| `CHAVE_DO_SITE` | Segredo igual ao do servidor |
