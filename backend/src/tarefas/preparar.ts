/* npm run preparar: deixa o banco pronto para uso. Pode rodar quantas vezes quiser. */
import { criarBanco } from '../banco.ts';
import { urlDoBanco } from '../config.ts';
import { porCatalogo } from './catalogo.ts';
import { porDono } from './dono.ts';
import { migrar } from './migrar.ts';

const banco = criarBanco(urlDoBanco());
try {
  const novas = await migrar(banco);
  console.log(novas.length ? `Estrutura: ${novas.join(', ')}` : 'Estrutura: já estava em dia');
  console.log((await porCatalogo(banco)) ? 'Dados iniciais: gravados' : 'Dados iniciais: já existiam, nada mudou');
  const { DONO_EMAIL: email, DONO_SENHA: senha } = process.env;
  if (email && senha) { await porDono(banco, email, senha); console.log(`Login do painel: ${email}`); }
  else console.log('Login do painel: preencha DONO_EMAIL e DONO_SENHA no .env e rode de novo');
} finally { await banco.end(); }
