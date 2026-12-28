# CorteCerto: front end

O site da barbearia: página inicial, produtos, agendamento e painel. A visão geral do projeto está no [README da raiz](../README.md).

## Rodar

O [back end](../backend/README.md) precisa estar no ar, porque o site busca nele os serviços, os barbeiros e a agenda. Depois, dentro desta pasta:

```bash
npm install
npm run dev
```

| Comando         | Uso                                |
| --------------- | ---------------------------------- |
| `npm run dev`   | Desenvolvimento, na porta 3000     |
| `npm run build` | Gera a versão de produção, também com o back end no ar |
| `npm start`     | Abre a versão de produção          |
| `npm run tipos` | Confere os tipos do TypeScript     |

## Tecnologias

| Ferramenta                                                                   | Uso                                       |
| ---------------------------------------------------------------------------- | ----------------------------------------- |
| [Next.js 16](https://nextjs.org) (App Router)                                | Páginas estáticas, atualizadas a cada minuto |
| [React 19](https://react.dev) e [TypeScript](https://www.typescriptlang.org) | Interface                                 |
| [Tailwind CSS 4](https://tailwindcss.com)                                    | Estilos e cores, em `src/app/globals.css` |
| [Motion](https://motion.dev)                                                 | Animações de entrada                      |

## Estrutura

```text
src/
  app/                rotas do Next.js
    page.tsx          página inicial, com a ordem das seções
    produtos/         página da linha de produtos
    agendar/          página do agendamento
    painel/           painel da barbearia, com uma pasta por tela
    globals.css       cores, tamanhos de texto e animações em CSS
  components/
    layout/           topo e rodapé
    secoes/           uma seção da página inicial por arquivo
    produtos/         vitrine, carrossel do celular, botão de separar e barra da sacola
    agendar/          formulário, calendário e confirmação
    painel/           login, agenda do dia e telas de cadastro
    ui/               peças menores e o acesso ao cadastro, em Cadastro.tsx
  lib/
    dados.ts          textos fixos: contatos, tipos de fio e dúvidas
    cadastro.ts       serviços, barbeiros, produtos e horário da casa, lidos no servidor
    api.ts            agenda, reservas, login e cadastros, chamados pelo navegador
    acoes.ts          atualiza o site assim que o dono salva
    imagem.ts         reduz a foto e apara o fundo antes de enviar
    fotos.ts          endereço de uma foto, do site ou enviada pelo painel
    feriados.ts       feriados nacionais, inclusive os que mudam de data
    endereco.ts       onde está o back end, a chave do site e o endereço público
    tipos.ts          formato do que o back end devolve
    tempo.ts          datas e horas, sempre no horário de Brasília
    texto.ts          listas de nomes e títulos que encolhem para caber
    proximo.ts        cálculo da próxima vaga
    contato.ts        links do WhatsApp e do mapa
    sacola.ts         produtos separados, guardados no navegador
  proxy.ts            repassa ao back end o que chega em /api
vercel.json           região da hospedagem
public/img/           ferramentas, bustos, relógio, produtos e mechas em 3D, e imagem de compartilhamento
estudio/              modelos 3D das imagens (não vai para produção)
```

## Conversa com o back end

- **Cadastro:** `src/app/layout.tsx` lê serviços, barbeiros, produtos e horários no servidor, e as telas usam `useCadastro()`. O que é salvo no painel aparece na hora. Uma mudança feita direto no banco leva cerca de um minuto.
- **Agenda e reservas:** o navegador chama `/api/...`, e `src/proxy.ts` repassa ao back end. Por ser o mesmo endereço do site, o login do painel fica num cookie protegido. O repasse leva `CHAVE_DO_SITE` e o endereço de quem pediu, para os limites de tentativas contarem cada visitante.
- **Atualização:** as telas com horários consultam de novo a cada 30 segundos e quando a pessoa volta para a aba.
- **Erros:** `409` é horário preenchido por outra pessoa, e `401` leva o painel de volta ao login. Nos demais, a tela mostra a mensagem que o back end mandou.
- **Variáveis:** `API_URL` e `CHAVE_DO_SITE`, descritas em `.env.example`. No computador não precisa de nenhuma. Na Vercel as duas são obrigatórias, e mudar o valor pede uma nova publicação. O caminho está em [docs/publicar.md](../docs/publicar.md).

## Entrada e cabeçalho

- **Entrada (2,5 s):** a marca aparece e some, a tesoura corta a cortina de baixo para cima em um golpe só e as metades abrem. As letras saem de trás dos postes. Os tempos são as constantes no alto de `src/components/secoes/Abertura.tsx` (`SURGE`, `SOME`, `CORTA`, `ABRE`, `PASSOU` e `FIM`, em segundos).
- **Quando ela não aparece:** com "reduzir movimento" ligado, em links para uma seção (`/#agenda`) e ao voltar de outra página do site. Rolar, tocar ou teclar acelera a entrada.
- **Rolagem:** a tela fica presa enquanto CORTE sai para a esquerda e CERTO para a direita, cada um com a sua metade do fundo. Atrás aparece "Hora marcada é hora cumprida". O comprimento é a `height` de `.abertura` em `globals.css`; `SAI`, em `Abertura.tsx`, é a parte dela em que as metades andam.
- **Postes:** `src/components/ui/Poste.tsx` é a haste do "T" de cada palavra. Eles giram devagar em sentidos opostos, aceleram ao descer a página e invertem ao subir. A velocidade normal é `CALMO`, em voltas por segundo.
- **Relógio:** `src/components/ui/Relogio.tsx` marca a hora de Brasília, com o pente nos minutos e o pincel nas horas. Durante a rolagem os ponteiros correm até a hora certa; `VOLTAS` diz quantos minutos eles percorrem.
- **Com "reduzir movimento" ligado:** os postes ficam parados, nada fica preso na rolagem e a frase vira uma faixa azul logo abaixo.
- **Cabeçalho:** `src/components/layout/Topo.tsx` fica sempre fixo e vira uma barra compacta ao descer. As medidas estão em `globals.css`, na parte "Topo".

## Painel

As telas são Agenda, Serviços, Barbeiros, Produtos e Horários. As três do meio usam a mesma peça (`src/components/painel/Tela.tsx`): a lista de um lado e o formulário do outro. No celular aparece um de cada vez.

- **Salvar:** `useFormulario`, em `formulario.tsx`, guarda o que foi digitado até a pessoa salvar ou descartar. Trocar de tela ou precisar entrar de novo não perde nada, mas fechar a aba perde, e o navegador avisa antes.
- **Tirar do site:** o item vai para o grupo "Fora do site" e pode voltar. Nada é apagado.
- **Fotos:** a foto é reduzida no aparelho antes de subir. Com fundo transparente ela aparece recortada, e com fundo comum preenche o quadro. Sem foto, o produto mostra o nome e o barbeiro fica só com o texto.
- **Feriados:** a tela Horários lista os nacionais dos próximos 12 meses. A casa abre em todos, a não ser nos que o dono fechar.
- **Quem já tinha marcado:** se uma mudança de horário, folga ou feriado deixar um cliente sem atendimento, um aviso aparece no alto do painel, com link para cada um, até o dono cancelar ou voltar atrás.

## Barbeiros e calendário

- **Barbeiros:** cada painel de `src/components/secoes/Barbeiros.tsx` lê um barbeiro do cadastro. O campo `corte` tem o nome do corte, a explicação, a descrição da imagem e o serviço que o botão já deixa escolhido. A foto troca no painel, em qualquer proporção. Com número ímpar de barbeiros, o último ocupa a largura toda.
- **Calendário:** `src/components/agendar/Calendario.tsx` mostra o mês inteiro. Cada dia traz a primeira vaga e quantas ainda há; em telas estreitas, um a três pontos fazem esse papel. Setas, Home, End, Page Up e Page Down andam pelos dias.
- **Período aberto:** quantos dias à frente dá para agendar é uma das regras da tela Horários.

## Produtos

- **Dados:** a lista vem do painel. As fotos dos oito produtos de amostra estão em `public/img`, e as enviadas pelo painel ficam no banco.
- **Favoritos:** a seção da página inicial (`src/components/secoes/Favoritos.tsx`) lê o campo `favorito` de cada barbeiro. Com os quatro de amostra, a foto é uma só (`favoritos.webp`). Quando um favorito muda, cada produto passa a mostrar a própria foto. Um produto preferido por dois barbeiros aparece uma vez, com os dois nomes.
- **Foto da linha:** a do alto de `/produtos` (`linha.webp`) é fixa e mostra os oito de amostra. Troque quando a linha real estiver definida.
- **Celular:** até 900 px de largura, os favoritos e a linha viram um carrossel de um produto por vez (`src/components/produtos/Carrossel.tsx`). Ele passa com o dedo, com as setas ou tocando no vizinho, e dá a volta. A palavra gigante atrás do produto e a cor da tela são escolhidas no painel. A foto sem fundo aparece solta, e a comum, dentro de um cartão.
- **Tipo de fio:** as mechas de `src/components/produtos/Vitrine.tsx` filtram a lista pelo campo `fios` de cada produto.
- **Sacola:** nada é cobrado no site. O que foi separado fica no navegador e segue por dois caminhos: junto com o agendamento, e aparece no painel ao abrir o atendimento, ou em uma mensagem pronta no WhatsApp.

## Trocar o conteúdo

Serviços, produtos, preços, barbeiros, fotos, horários e feriados mudam no painel. Contatos e dúvidas ficam em `src/lib/dados.ts`, e os títulos, em cada seção, em `src/components/secoes`.

## Imagens em 3D

O poste, a tesoura, a máquina, a navalha, o pincel, o pente, o vidro, o relógio e os quatro bustos foram modelados em código para este site. Para renderizar de novo é preciso ter o Google Chrome:

```bash
cd estudio
npm install
node render.mjs maquina,pente 1500 200 50
node exportar.cjs
```

O primeiro comando `node` recebe os itens, a largura, as amostras e o limite de segundos por item. O segundo leva o resultado para `public/img`. Os bustos (`rafa`, `teo`, `duda` e `nando`) têm o rosto e o cabelo descritos em `estudio/cabecas.js` e pedem mais tempo: `node render.mjs rafa,teo,duda,nando 1000 400 300`. O poste tem um passo próprio, porque as faixas são desenhadas pelo site: `node render.mjs poste,poste-claro 480 260 42` e depois `node poste.cjs`. As fotos de produtos e as mechas estão em `estudio/produtos.js`, com rótulos desenhados na fonte da marca. Depois do `render.mjs`, elas passam por `node limpar.cjs`, que tira o granulado e leva para `public/img`. As medidas usadas foram `1680 320 140` em `favoritos,linha`, `880 400 72` nos produtos, `720 300 42` nos recortes sem fundo (`solo-<id>`) e `420 400 45` nas mechas (`fio-liso`, `fio-ondulado` e as outras). Se a abertura do site mudar, `node compartilhar.mjs http://localhost:3000/` refaz a imagem de compartilhamento com o site no ar.
