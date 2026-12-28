# CorteCerto: front end

O site da barbearia: página inicial, produtos, agendamento e painel. A visão geral do projeto está no [README da raiz](../README.md).

## Rodar

Dentro desta pasta:

```bash
npm install
npm run dev
```

| Comando         | Uso                                |
| --------------- | ---------------------------------- |
| `npm run dev`   | Desenvolvimento, na porta 3000     |
| `npm run build` | Gera a versão de produção          |
| `npm start`     | Abre a versão de produção          |
| `npm run tipos` | Confere os tipos do TypeScript     |

## Tecnologias

| Ferramenta                                                                   | Uso                                       |
| ---------------------------------------------------------------------------- | ----------------------------------------- |
| [Next.js 16](https://nextjs.org) (App Router)                                | Páginas geradas de forma estática         |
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
    painel/           painel da barbearia
    globals.css       cores, tamanhos de texto e animações em CSS
  components/
    layout/           topo e rodapé
    secoes/           uma seção da página inicial por arquivo
    produtos/         vitrine, carrossel do celular, botão de separar e barra da sacola
    agendar/          formulário, calendário e confirmação
    painel/           agenda do dia
    ui/               peças menores, usadas em várias telas
  lib/
    dados.ts          conteúdo: contatos, serviços, barbeiros, produtos, horários e dúvidas
    api.ts            uma função por rota do back end
    agenda.ts         back end simulado no navegador (sai quando o real entrar)
    tipos.ts          formato do agendamento e dos erros
    tempo.ts          datas e horas, sempre no horário de Brasília
    proximo.ts        cálculo da próxima vaga
    contato.ts        links do WhatsApp e do mapa
    sacola.ts         produtos separados, guardados no navegador
public/img/           ferramentas, bustos, relógio, produtos e mechas em 3D, e imagem de compartilhamento
estudio/              modelos 3D das imagens (não vai para produção)
```

## Ligar o back end

As telas consultam e gravam agendamentos por `src/lib/api.ts`. Hoje cada função usa `src/lib/agenda.ts`, que simula o back end no navegador. Para ligar o real, troque o corpo de cada função por um `fetch` e mantenha os nomes e os tipos. As rotas e as regras estão em [`backend/README.md`](../backend/README.md).

- **Erros:** o site trata `409` como horário preenchido. Nos demais, mostra a mensagem de `ErroApi`.
- **Serviços e barbeiros:** as telas ainda leem direto de `dados.ts`. Quando vierem do banco, passe a buscá-los por `listarServicos` e `listarBarbeiros`.

Com tudo ligado, apague `src/lib/agenda.ts`.

## Entrada e cabeçalho

- **Entrada (2,5 s):** a marca aparece e some, a tesoura corta a cortina de baixo para cima em um golpe só e as metades abrem. As letras saem de trás dos postes. Os tempos são as constantes no alto de `src/components/secoes/Abertura.tsx` (`SURGE`, `SOME`, `CORTA`, `ABRE`, `PASSOU` e `FIM`, em segundos).
- **Quando ela não aparece:** com "reduzir movimento" ligado, em links para uma seção (`/#agenda`) e ao voltar de outra página do site. Rolar, tocar ou teclar acelera a entrada.
- **Rolagem:** a tela fica presa enquanto CORTE sai para a esquerda e CERTO para a direita, cada um com a sua metade do fundo. Atrás aparece "Hora marcada é hora cumprida". O comprimento é a `height` de `.abertura` em `globals.css`; `SAI`, em `Abertura.tsx`, é a parte dela em que as metades andam.
- **Postes:** `src/components/ui/Poste.tsx` é a haste do "T" de cada palavra. Eles giram devagar em sentidos opostos, aceleram ao descer a página e invertem ao subir. A velocidade normal é `CALMO`, em voltas por segundo.
- **Relógio:** `src/components/ui/Relogio.tsx` marca a hora de Brasília, com o pente nos minutos e o pincel nas horas. Durante a rolagem os ponteiros correm até a hora certa; `VOLTAS` diz quantos minutos eles percorrem.
- **Com "reduzir movimento" ligado:** os postes ficam parados, nada fica preso na rolagem e a frase vira uma faixa azul logo abaixo.
- **Cabeçalho:** `src/components/layout/Topo.tsx` fica sempre fixo e vira uma barra compacta ao descer. As medidas estão em `globals.css`, na parte "Topo".

## Barbeiros e calendário

- **Barbeiros:** cada painel de `src/components/secoes/Barbeiros.tsx` lê o barbeiro em `dados.ts`. O campo `corte` tem o nome do corte, a explicação, a descrição da imagem e o serviço que o botão já deixa escolhido. A imagem é `public/img/<id>.webp`. Para usar uma foto no lugar do busto, salve com o mesmo nome, fundo transparente e proporção 45:42.
- **Calendário:** `src/components/agendar/Calendario.tsx` mostra o mês inteiro. Cada dia traz a primeira vaga e quantas ainda há; em telas estreitas, um a três pontos fazem esse papel. Setas, Home, End, Page Up e Page Down andam pelos dias.
- **Período aberto:** `diasAbertos`, em `dados.ts`, é quantos dias à frente dá para agendar.

## Produtos

- **Dados:** a lista fica em `produtos`, em `dados.ts`. A foto é `public/img/<id>.webp`, na proporção 4:5. Para usar a foto de um produto real, salve com o mesmo nome.
- **Favoritos:** a seção da página inicial (`src/components/secoes/Favoritos.tsx`) lê o campo `favorito` de cada barbeiro. A foto é uma só, com os quatro produtos na ordem dos barbeiros. Ao trocar um favorito, refaça `favoritos.webp`.
- **Celular:** até 900 px de largura, os favoritos e a linha viram um carrossel de um produto por vez (`src/components/produtos/Carrossel.tsx`). Ele passa com o dedo, com as setas ou tocando no vizinho, e dá a volta. Em `dados.ts`, `curto` é o nome gigante atrás do produto, `fundo` é a cor da tela e `deitado` marca embalagens mais largas que altas. A imagem é `public/img/solo-<id>.webp`, sem fundo.
- **Tipo de fio:** as mechas de `src/components/produtos/Vitrine.tsx` filtram a lista pelo campo `fios` de cada produto.
- **Sacola:** nada é cobrado no site. O que foi separado fica no navegador e segue por dois caminhos: junto com o agendamento, na observação que o barbeiro lê no painel, ou em uma mensagem pronta no WhatsApp.

## Trocar o conteúdo

Contatos, serviços, produtos, preços, barbeiros, horários, feriados e dúvidas ficam em `src/lib/dados.ts`. Os títulos ficam em cada seção, em `src/components/secoes`.

## Imagens em 3D

O poste, a tesoura, a máquina, a navalha, o pincel, o pente, o vidro, o relógio e os quatro bustos foram modelados em código para este site. Para renderizar de novo é preciso ter o Google Chrome:

```bash
cd estudio
npm install
node render.mjs maquina,pente 1500 200 50
node exportar.cjs
```

O primeiro comando `node` recebe os itens, a largura, as amostras e o limite de segundos por item. O segundo leva o resultado para `public/img`. Os bustos (`rafa`, `teo`, `duda` e `nando`) têm o rosto e o cabelo descritos em `estudio/cabecas.js` e pedem mais tempo: `node render.mjs rafa,teo,duda,nando 1000 400 300`. O poste tem um passo próprio, porque as faixas são desenhadas pelo site: `node render.mjs poste,poste-claro 480 260 42` e depois `node poste.cjs`. As fotos de produtos e as mechas estão em `estudio/produtos.js`, com rótulos desenhados na fonte da marca. Depois do `render.mjs`, elas passam por `node limpar.cjs`, que tira o granulado e leva para `public/img`. As medidas usadas foram `1680 320 140` em `favoritos,linha`, `880 400 72` nos produtos, `720 300 42` nos recortes sem fundo (`solo-<id>`) e `420 400 45` nas mechas (`fio-liso`, `fio-ondulado` e as outras). Se a abertura do site mudar, `node compartilhar.mjs http://localhost:3000/` refaz a imagem de compartilhamento com o site no ar.
