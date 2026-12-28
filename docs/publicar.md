# Publicar a CorteCerto

O banco vai para o Supabase, e o servidor e o site vão para a Vercel, em dois projetos do mesmo repositório. Tudo fica em São Paulo. A configuração já está nos arquivos: o que falta é entrar com as suas contas e colar as variáveis.

Você precisa de uma conta no [GitHub](https://github.com), uma no [Supabase](https://supabase.com) e uma na [Vercel](https://vercel.com), que aceitam o login do GitHub.

## Quanto custa

| Serviço  | Grátis                                                                    | Pago                                                        |
| -------- | ------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Vercel   | Hobby: só para uso pessoal, sem fim comercial                             | Pro, US$ 20 por mês: o que a regra deles pede para um negócio |
| Supabase | Free: sem cópia de segurança, e o banco para depois de uma semana sem uso | Pro, a partir de US$ 25 por mês: cópia diária, guardada por 7 dias |

O plano grátis dos dois serve para testar e mostrar ao cliente. Para a barbearia usar de verdade, conte com os dois pagos. Valores vistos em 28 de dezembro de 2026, nas páginas da [Vercel](https://vercel.com/pricing) e do [Supabase](https://supabase.com/pricing).

## 1. Mandar o código para o GitHub

A Vercel publica o que está na `main` do GitHub, não o que está no seu computador. Faça o commit e o push antes de começar.

## 2. Criar o banco no Supabase

1. Crie um projeto novo. Em região, escolha **South America (São Paulo)**.
2. Na senha do banco, use só letras e números, e guarde-a.
3. Se aparecer a opção de ligar a **Data API**, deixe desligada. O projeto não usa.
4. Com o projeto pronto, clique em **Connect**, no alto da página, e copie o endereço **Transaction pooler** (o de porta 6543).
5. Em **Database Settings**, na parte **SSL Configuration**, baixe o certificado e salve o arquivo `.crt` dentro da pasta `backend`.

## 3. Preparar o banco

Na pasta `backend`, rode:

```bash
npm install
npm run publicar
```

Na primeira vez ele cria o arquivo `backend/.env.producao` e para. Preencha as três linhas:

- `DATABASE_URL`: o endereço copiado, com `[YOUR-PASSWORD]` trocado pela senha do banco
- `DONO_EMAIL` e `DONO_SENHA`: o login do painel na internet. Use uma senha nova

Rode `npm run publicar` de novo. Ele cria as tabelas, grava o conteúdo de amostra e o login, confere se as tabelas estão protegidas e escreve dois arquivos com o que a Vercel vai pedir:

- `backend/.env.vercel`, para o servidor
- `frontend/.env.vercel`, para o site

Esses arquivos têm senhas. O Git já os ignora; não os mande para ninguém.

## 4. Publicar o servidor

1. Na Vercel, clique em **Add New**, **Project** e importe o repositório `CorteCerto`.
2. Dê o nome `cortecerto-api`.
3. Em **Root Directory**, escolha `backend`.
4. Em **Environment Variables**, clique em **Import .env** e escolha `backend/.env.vercel`.
5. Clique em **Deploy**.
6. No fim, abra o projeto e copie o endereço curto que aparece em **Domains**, como `cortecerto-api.vercel.app`. O endereço comprido, com letras sorteadas, é fechado e não serve.

Para conferir, abra esse endereço com `/saude` no fim. A resposta é `{"ok":true}`.

## 5. Publicar o site

1. Clique em **Add New**, **Project** e importe o mesmo repositório outra vez.
2. Dê o nome `cortecerto`.
3. Em **Root Directory**, escolha `frontend`.
4. Em **Environment Variables**, importe `frontend/.env.vercel` e preencha `API_URL` com o endereço do passo anterior.
5. Clique em **Deploy**.

O servidor precisa estar no ar antes, porque o site busca nele os serviços e os barbeiros enquanto é gerado.

## 6. Conferir

- [ ] A página inicial abre e mostra a próxima vaga livre
- [ ] Uma reserva de teste em `/agendar` confirma, e o botão de cancelar funciona
- [ ] O login entra em `/painel`, e a reserva de teste aparece no dia certo
- [ ] Mudar um preço no painel muda o site na hora

Antes de passar o endereço a clientes, troque o conteúdo de amostra e escreva o aviso de privacidade. A lista completa está no [README](../README.md#antes-de-abrir-para-clientes).

## Depois de publicado

- **Atualizar:** todo push na `main` publica de novo. As tabelas são atualizadas junto, se houver arquivo novo em `backend/banco`.
- **Trocar a senha do painel:** mude `DONO_SENHA` em `backend/.env.producao` e rode `npm run publicar`. Quem estiver dentro do painel sai.
- **Domínio próprio:** no projeto do site, abra **Settings**, **Domains**, e siga as instruções. Depois, em **Deployments**, use **Redeploy** para o endereço novo entrar na imagem de compartilhamento.
- **Mudar uma variável:** só vale depois de um **Redeploy**.

## Se algo der errado

| O que aparece                                              | O que fazer                                                                       |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `npm run publicar` para com uma frase                      | A frase diz o que corrigir. Nada fica pela metade: pode rodar de novo             |
| "Falta API_URL" ou "Falta CHAVE_DO_SITE"                   | Cadastre a variável no projeto citado e faça um **Redeploy**                      |
| "O back end não respondeu" ou "respondeu 401", ao gerar o site | `API_URL` está errado. Confira se é o endereço curto do servidor              |
| "O site e o servidor estão com chaves diferentes"          | Cole nos dois projetos o mesmo `CHAVE_DO_SITE` e faça um **Redeploy** nos dois    |
| O site abre, mas a agenda não carrega                      | Veja no Supabase se o projeto está pausado, e na Vercel, em **Logs** do servidor  |

## Usar outra hospedagem

O servidor roda em qualquer lugar com Node.js 24: `npm start`, com `NODE_ENV=production` e as variáveis de `backend/.env.vercel`. A porta vem de `PORT`, e as tabelas são criadas quando ele sobe. O site também, com `npm run build` e `npm start`, desde que a hospedagem preencha sozinha o cabeçalho `x-forwarded-for`; é por ele que os limites de tentativas separam um visitante do outro.
