/* npm run publicar: prepara o banco da internet e escreve as variáveis que a hospedagem pede. Pode rodar quantas vezes quiser.
   Os dados vêm de .env.producao, separado do .env para nada do computador ir parar lá por engano. O passo a passo está em docs/publicar.md. */
import { X509Certificate } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { criarBanco } from '../banco.ts';
import { codigoDoBanco } from '../erros.ts';
import { novoCodigo } from '../senha.ts';
import { porCatalogo } from './catalogo.ts';
import { porDono } from './dono.ts';
import { migrar } from './migrar.ts';

const RAIZ = new URL('../../', import.meta.url), DADOS = new URL('.env.producao', RAIZ), SERVIDOR = new URL('.env.vercel', RAIZ), SITE = new URL('../frontend/.env.vercel', RAIZ);
const MODELO = `# Os dados da CorteCerto na internet. Este arquivo não vai para o GitHub.

# No Supabase: botão "Connect", opção "Transaction pooler". Troque [YOUR-PASSWORD] pela senha do banco.
DATABASE_URL=

# O login do painel na internet. Use uma senha nova, com 10 caracteres ou mais.
DONO_EMAIL=
DONO_SENHA=
`;

/** Um problema que a pessoa resolve sozinha: aparece só a frase, sem o rastro do código. */
class Parou extends Error {}

function lerDados() {
  if (!existsSync(DADOS)) { writeFileSync(DADOS, MODELO); throw new Parou('Criei o arquivo backend/.env.producao. Preencha as três linhas e rode este comando de novo.'); }
  const { DATABASE_URL: url = '', DONO_EMAIL: email = '', DONO_SENHA: senha = '' } = parseEnv(readFileSync(DADOS, 'utf8')) as Record<string, string>;
  const faltam = Object.entries({ DATABASE_URL: url, DONO_EMAIL: email, DONO_SENHA: senha }).filter(([, v]) => !v.trim()).map(([k]) => k);
  if (faltam.length) throw new Parou(`Falta preencher ${new Intl.ListFormat('pt-BR').format(faltam)} em backend/.env.producao.`);
  if (/\[.*\]/.test(url)) throw new Parou('Em DATABASE_URL ainda há um trecho entre colchetes. Troque-o, com os colchetes, pela senha do banco.');
  if (senha.trim().length < 10) throw new Parou('DONO_SENHA precisa de 10 caracteres ou mais.');
  if (/@db\.[^/]+\.supabase\.co/.test(url)) throw new Parou('Esse é o endereço "Direct connection", que a Vercel não alcança. No Supabase, copie o "Transaction pooler".');
  if (/\.pooler\.supabase\.com:5432/.test(url)) throw new Parou('Esse é o endereço "Session pooler", que esgota as conexões na Vercel. No Supabase, copie o "Transaction pooler", de porta 6543.');
  if (!URL.canParse(url.trim())) throw new Parou('DATABASE_URL não está no formato certo. Se a senha do banco tiver símbolos como @, # ou /, crie outra só com letras e números no Supabase, em Database Settings.');
  return { url: url.trim(), email: email.trim(), senha: senha.trim() };
}

/** O arquivo baixado do Supabase, em uma linha, do jeito que cabe numa variável. */
function lerCertificado(): string | undefined {
  const arquivo = readdirSync(RAIZ).find((a) => /\.(crt|cer|pem)$/i.test(a));
  if (!arquivo) return undefined;
  const partes = readFileSync(new URL(arquivo, RAIZ), 'utf8').match(/-----BEGIN CERTIFICATE-----[^-]+-----END CERTIFICATE-----/g);
  if (!partes) throw new Parou(`backend/${arquivo} não é um certificado. Baixe de novo no Supabase: Database Settings, SSL Configuration.`);
  return partes.map((p) => new X509Certificate(p).raw.toString('base64')).join(',');
}

function explicar(e: unknown): string | undefined {
  const codigo = codigoDoBanco(e) ?? '', texto = e instanceof Error ? e.message : '';
  if (/SELF_SIGNED|UNABLE_TO|CERT_/.test(codigo)) return 'Não deu para conferir o certificado do banco. No Supabase, em Database Settings, SSL Configuration, baixe o certificado e salve o arquivo .crt dentro da pasta backend.';
  if (codigo === '28P01' || /password authentication failed|Authentication credentials are invalid/i.test(texto)) return 'O banco recusou a senha. Confira a de DATABASE_URL ou crie outra no Supabase, em Database Settings.';
  if (/tenant or user not found/i.test(texto)) return 'O Supabase não reconheceu o projeto. Copie de novo o endereço "Transaction pooler", inteiro: o usuário tem o formato postgres.código-do-projeto.';
  if (['42P01', '42703', '42710', '42P07'].includes(codigo)) return `As tabelas do Supabase não batem com as do projeto (${texto}). Se o banco ainda não tem dados de verdade, crie um projeto novo no Supabase e rode este comando antes de qualquer outra coisa.`;
  if (/ENOTFOUND|EAI_AGAIN/.test(codigo)) return 'O endereço do banco não existe ou a internet caiu. Copie de novo o "Transaction pooler" do Supabase.';
  if (/ETIMEDOUT|ECONNREFUSED|ENETUNREACH/.test(codigo) || /timeout/i.test(texto)) return 'O banco não respondeu. Veja no Supabase se o projeto está ativo: no plano gratuito, ele é pausado depois de uma semana sem uso.';
  return undefined;
}

async function publicar() {
  const { url, email, senha } = lerDados(), certificado = lerCertificado(), banco = criarBanco(url, certificado);
  try {
    const novas = await migrar(banco);
    console.log(novas.length ? `Tabelas: ${novas.join(', ')}` : 'Tabelas: já estavam em dia');
    console.log((await porCatalogo(banco)) ? 'Conteúdo de amostra: gravado, para trocar no painel' : 'Conteúdo: já existia, nada mudou');
    await porDono(banco, email, senha);
    console.log(`Login do painel: ${email}`);
    const { rows: abertas } = await banco.query<{ tabela: string }>("select relname as tabela from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity");
    if (abertas.length) throw new Parou(`Sem proteção por linha: ${abertas.map((t) => t.tabela).join(', ')}. No Supabase, qualquer pessoa poderia ler essas tabelas. Ligue o RLS nelas antes de publicar.`);
    console.log('Proteção por linha: ligada em todas as tabelas');
  } finally { await banco.end(); }

  // a chave continua a mesma quando o comando roda de novo, para não separar o site do servidor
  const chave = (existsSync(SERVIDOR) && parseEnv(readFileSync(SERVIDOR, 'utf8')).CHAVE_DO_SITE) || novoCodigo();
  writeFileSync(SERVIDOR, `DATABASE_URL=${url}\n${certificado ? `BANCO_CERTIFICADO=${certificado}\n` : ''}CHAVE_DO_SITE=${chave}\n`);
  writeFileSync(SITE, `API_URL=\nCHAVE_DO_SITE=${chave}\n`);
  console.log('\nPronto. As variáveis para colar na Vercel estão em:\n  backend/.env.vercel   projeto do servidor\n  frontend/.env.vercel  projeto do site; falta só API_URL, o endereço do servidor');
}

await publicar().catch((e: unknown) => {
  const frase = e instanceof Parou ? e.message : explicar(e);
  if (!frase) throw e;
  console.error(`\n${frase}`);
  process.exitCode = 1;
});
