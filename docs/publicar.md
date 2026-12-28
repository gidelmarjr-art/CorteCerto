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
2. Crie a senha do banco e guarde-a. O Supabase não a mostra de novo, mas dá para trocar em **Database Settings**.
3. Se aparecer a opção de ligar a **Data API**, deixe desligada. O projeto não usa.
4. Com o projeto pronto, clique em **Connect**, no alto da página, e copie o endereço **Transaction pooler** (o de porta 6543).
5. Em **Database Settings**, na parte **SSL Configuration**, baixe o certificado e salve o arquivo `.crt` dentro da pasta `backend`.

## 3. Preparar o banco

Não precisa colar nada no **SQL Editor** do Supabase: o comando abaixo cria as tabelas. Se você já colou os arquivos de `backend/banco` lá, tudo bem, ele reconhece e segue. Mas rode mesmo assim, porque as tabelas sozinhas estão vazias e sem o login do painel.

Na pasta `backend`, rode:

```bash
npm install
npm run publicar
```

Na primeira vez ele cria o arquivo `backend/.env.producao` e para. Preencha as três linhas:

- `DATABASE_URL`: o endereço copiado, com `[YOUR-PASSWORD]` trocado pela senha do banco, do jeito que ela é
- `DONO_EMAIL` e `DONO_SENHA`: o login do painel na internet. Use uma senha nova, com 10 caracteres ou mais

Rode `npm run publicar` de novo. Se faltar algo, ele diz o quê; acerte e repita até aparecer **Pronto**. Ele cria as tabelas, grava o conteúdo de amostra e o login, confere se as tabelas estão protegidas e escreve dois arquivos com o que a Vercel vai pedir:

- `backend/.env.vercel`, para o servidor
- `frontend/.env.vercel`, para o site

Esses arquivos têm senhas. O Git já os ignora; não os mande para ninguém.

## 4. Publicar o servidor

Só comece com o `backend/.env.vercel` já criado pelo passo anterior. Sem as variáveis dele, a publicação para.

1. Na Vercel, clique em **Add New**, **Project** e importe o repositório `CorteCerto`.
2. A Vercel encontra as duas pastas e sugere juntar tudo num projeto só (**Services**). Não use essa opção nem o texto de **Copy prompt**: na linha `backend`, clique em **Import single project**.
3. Dê o nome `cortecerto-api` e confira se **Root Directory** está em `backend`.
4. Em **Environment Variables**, clique em **Import .env** e escolha `backend/.env.vercel`. Antes de seguir, veja se os três nomes apareceram: `DATABASE_URL`, `BANCO_CERTIFICADO` e `CHAVE_DO_SITE`.
5. Clique em **Deploy**.
6. No fim, abra o projeto e copie o endereço curto que aparece em **Domains**, como `cortecerto-api.vercel.app`. O endereço comprido, com letras sorteadas, é fechado e não serve.

Para conferir, abra esse endereço com `/saude` no fim. A resposta é `{"ok":true}`.

Se a publicação falhar, não importe o repositório de novo: isso cria outro projeto. Acerte o que faltou no mesmo projeto e use **Redeploy**. No fim ficam dois projetos, um para cada pasta.

## 5. Publicar o site

1. Clique em **Add New**, **Project** e importe o mesmo repositório outra vez.
2. Agora clique em **Import single project** na linha `frontend`.
3. Dê o nome `cortecerto` e confira se **Root Directory** está em `frontend`.
4. Em **Environment Variables**, importe `frontend/.env.vercel` e preencha `API_URL` com o endereço do passo anterior.
5. Clique em **Deploy**.

O servidor precisa estar no ar antes, porque o site busca nele os serviços e os barbeiros enquanto é gerado. É também por isso que são dois projetos: no modo **Services**, que ainda é beta, um não alcança o outro nessa hora.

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
| `relation "..." already exists`, no SQL Editor              | A tabela já foi criada. Não rode de novo; siga para `npm run publicar`            |
| "Falta DATABASE_URL", "CHAVE_DO_SITE" ou "API_URL"          | No projeto, abra **Settings**, **Environment Variables**, e importe o `.env.vercel` dele. Depois, em **Deployments**, faça um **Redeploy** |
| "O back end não respondeu" ou "respondeu 401", ao gerar o site | `API_URL` está errado. Confira se é o endereço curto do servidor              |
| "O site e o servidor estão com chaves diferentes"          | Cole nos dois projetos o mesmo `CHAVE_DO_SITE` e faça um **Redeploy** nos dois    |
| O push não aparece em **Deployments**                      | Veja em **Settings**, **Activity**. Se disser "canceled: ignored build step", há uma regra cancelando: em **Build and Deployment**, deixe **Ignored Build Step** em **Automatic** |
| O `/saude` fica carregando e não responde                  | O servidor travou ao ligar. Na pasta `backend`, rode `npm run teste`: um dos testes liga o servidor do jeito da Vercel |
| O site abre, mas a agenda não carrega                      | Veja no Supabase se o projeto está pausado, e na Vercel, em **Logs** do servidor  |

## Usar outra hospedagem

O servidor roda em qualquer lugar com Node.js 24: `npm start`, com `NODE_ENV=production` e as variáveis de `backend/.env.vercel`. A porta vem de `PORT`, e as tabelas são criadas quando ele sobe. O site também, com `npm run build` e `npm start`, desde que a hospedagem preencha sozinha o cabeçalho `x-forwarded-for`; é por ele que os limites de tentativas separam um visitante do outro.
