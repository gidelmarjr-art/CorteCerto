/** Um problema que a pessoa resolve sozinha: aparece só a frase, sem o rastro do código. */
export class Parou extends Error {}

/** A linha como foi escrita. O leitor de .env do Node corta no "#", e senha pode ter "#". */
const linha = (texto: string, nome: string) => (new RegExp(`^[ \\t]*${nome}[ \\t]*=(.*)$`, 'm').exec(texto)?.[1] ?? '').trim().replace(/^(["'])(.*)\1$/, '$2');

/** O endereço do banco com a senha do jeito que veio: entre os colchetes do modelo do Supabase, ou com símbolos que um endereço não aceita. */
function arrumarSenha(url: string): string {
  const partes = /^(\w+:\/\/[^:/]+:)(.*)(@[^@]+)$/.exec(url);
  if (!partes) return url;
  const senha = partes[2]!.replace(/^\[(.*)\]$/, '$1');
  return partes[1]! + (/%[0-9a-f]{2}/i.test(senha) ? senha : encodeURIComponent(senha)) + partes[3]!;
}

/** Lê o .env.producao e aponta de uma vez tudo o que falta acertar. */
export function lerDados(texto: string) {
  const [original, email, senha] = ['DATABASE_URL', 'DONO_EMAIL', 'DONO_SENHA'].map((n) => linha(texto, n)) as [string, string, string], url = arrumarSenha(original), erros: string[] = [];
  const faltam = Object.entries({ DATABASE_URL: url, DONO_EMAIL: email, DONO_SENHA: senha }).filter(([, v]) => !v).map(([k]) => k);
  if (faltam.length) erros.push(`Falta preencher ${new Intl.ListFormat('pt-BR').format(faltam)}.`);
  if (/YOUR-PASSWORD/i.test(url)) erros.push('Em DATABASE_URL, troque [YOUR-PASSWORD] pela senha do banco.');
  else if (/@db\.[^/]+\.supabase\.co/.test(url)) erros.push('DATABASE_URL está com o endereço "Direct connection", que a Vercel não alcança. No Supabase, copie o "Transaction pooler".');
  else if (/\.pooler\.supabase\.com:5432/.test(url)) erros.push('DATABASE_URL está com o endereço "Session pooler", que esgota as conexões na Vercel. No Supabase, copie o "Transaction pooler", de porta 6543.');
  else if (url && !(/^postgres(ql)?:\/\//.test(url) && URL.canParse(url))) erros.push('DATABASE_URL não está no formato certo. No Supabase, copie de novo o "Transaction pooler", inteiro.');
  if (senha && senha.length < 10) erros.push(`DONO_SENHA, o login do painel, precisa de 10 caracteres ou mais. A sua tem ${senha.length}.`);
  if (erros.length) throw new Parou(['Falta acertar em backend/.env.producao:', ...erros.map((e) => `  - ${e}`), 'Depois, rode este comando de novo.'].join('\n'));
  return { url, email, senha };
}
