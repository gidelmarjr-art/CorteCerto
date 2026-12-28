import { readFile } from 'node:fs/promises';
import { transacao, type Banco } from '../banco.ts';
import { paraHora } from '../tempo.ts';

interface Catalogo {
  regras: { passo: number; diasAbertos: number; antecedencia: number };
  funcionamento: { dia: number; abre: string; fecha: string }[];
  diasFechados: { data: string; motivo: string }[];
  servicos: { id: string; nome: string; frase: string; duracao: number; preco: number; ferramenta: string }[];
  produtos: { id: string; nome: string; curto: string; fundo: string; deitado: boolean; frase: string; uso: string; medida: string; preco: number; fios: string[]; imagem: string }[];
  barbeiros: { id: string; nome: string; especialidade: string; folga: number; almoco: number; corte: { nome: string; detalhe: string; imagem: string; servico: string }; favorito: { produto: string; motivo: string } }[];
}

/** Põe os dados iniciais num banco vazio. Num banco já em uso não mexe em nada, para não desfazer mudanças. */
export async function porCatalogo(banco: Banco): Promise<boolean> {
  const c = JSON.parse(await readFile(new URL('../../banco/catalogo.json', import.meta.url), 'utf8')) as Catalogo;
  return transacao(banco, async (t) => {
    const { rowCount } = await t.query('insert into regras (passo, dias_abertos, antecedencia) values ($1, $2, $3) on conflict do nothing', [c.regras.passo, c.regras.diasAbertos, c.regras.antecedencia]);
    if (!rowCount) return false;
    for (const f of c.funcionamento) await t.query('insert into funcionamento (dia, abre, fecha) values ($1, $2, $3)', [f.dia, f.abre, f.fecha]);
    for (const d of c.diasFechados) await t.query('insert into dias_fechados (data, motivo) values ($1, $2)', [d.data, d.motivo]);
    for (const [i, s] of c.servicos.entries()) await t.query('insert into servicos (id, nome, frase, duracao, preco, ferramenta, ordem) values ($1, $2, $3, $4, $5, $6, $7)', [s.id, s.nome, s.frase, s.duracao, s.preco, s.ferramenta, i]);
    for (const [i, p] of c.produtos.entries()) await t.query('insert into produtos (id, nome, curto, fundo, deitado, frase, uso, medida, preco, fios, imagem, ordem, foto, solo) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)', [p.id, p.nome, p.curto, p.fundo, p.deitado, p.frase, p.uso, p.medida, p.preco, p.fios, p.imagem, i, `/img/${p.id}.webp`, `/img/solo-${p.id}.webp`]);
    for (const [i, b] of c.barbeiros.entries()) await t.query('insert into barbeiros (id, nome, especialidade, folga, almoco, corte_nome, corte_detalhe, corte_imagem, corte_servico, favorito_produto, favorito_motivo, ordem, foto, recorte) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, true)', [b.id, b.nome, b.especialidade, b.folga, paraHora(b.almoco), b.corte.nome, b.corte.detalhe, b.corte.imagem, b.corte.servico, b.favorito.produto, b.favorito.motivo, i, `/img/${b.id}.webp`]);
    return true;
  });
}
