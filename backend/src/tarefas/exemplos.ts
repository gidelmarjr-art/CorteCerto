/* npm run exemplos: enche a agenda com clientes inventados, para ver o site e o painel com movimento.
   Rodar de novo troca os exemplos e não toca nas reservas de verdade. "npm run exemplos -- limpar" só tira. */
import { horarios, turnos, type Cadeira, type Faixa } from '../agenda.ts';
import { criarBanco, transacao } from '../banco.ts';
import { producao, urlDoBanco } from '../config.ts';
import { agora, diaDaSemana, FUSO, paraMin, somaDias } from '../tempo.ts';

const TELEFONE = '00000000000'; // é o que marca um agendamento como exemplo
const NOMES = ['Caio', 'Bruno', 'Igor', 'Davi', 'Lucas', 'André', 'Hugo', 'Vitor', 'Jonas', 'Enzo', 'Miguel', 'Alan', 'Otávio', 'Samuel', 'Breno', 'Ivo', 'Leandro', 'Ruan', 'Gael', 'Yuri', 'Tiago', 'Marcos', 'Pedro', 'Renan'] as const;
const SOBRENOMES = ['Prado', 'Sales', 'Matos', 'Rocha', 'Pinho', 'Luz', 'Leal', 'Brito', 'Reis', 'Farias', 'Paz', 'Couto', 'Dias', 'Góes', 'Maia', 'Castro', 'Sá', 'Nunes', 'Torres', 'Melo', 'Lira', 'Vaz', 'Serra', 'Pires'] as const;
const um = <T>(lista: readonly T[]) => lista[Math.floor(Math.random() * lista.length)] as T;

if (producao) throw new Error('Os exemplos são só para desenvolver. Nada foi gravado.');
const banco = criarBanco(urlDoBanco());
try {
  const n = await transacao(banco, async (t) => {
    await t.query('delete from agendamentos where telefone = $1', [TELEFONE]);
    if (process.argv.includes('limpar')) return 0;
    const cadeiras = (await t.query<Cadeira>('select id, folga, (extract(epoch from almoco) / 60)::int as almoco from barbeiros where ativo order by ordem')).rows;
    const servicos = (await t.query<{ id: string; duracao: number; preco: number }>('select id, duracao, preco from servicos where ativo')).rows;
    const semana = new Map((await t.query<{ dia: number; abre: string; fecha: string }>('select dia, abre::text, fecha::text from funcionamento')).rows.map((f) => [f.dia, [paraMin(f.abre), paraMin(f.fecha)] as Faixa]));
    const fechados = new Set((await t.query<{ data: string }>('select data::text from dias_fechados')).rows.map((f) => f.data)), passo = (await t.query<{ passo: number }>('select passo from regras')).rows[0]?.passo ?? 30;
    const { data: hoje, min } = agora(), linhas: unknown[][] = [];
    for (let i = -14; i <= 45; i++) {
      const data = somaDias(hoje, i), cheio = i <= 0 ? 0.72 : i <= 2 ? 0.56 : i <= 14 ? 0.34 : 0.16;
      if (fechados.has(data)) continue;
      for (const c of cadeiras) {
        const partes = turnos(semana.get(diaDaSemana(data)), c, data), ocupados: Faixa[] = [];
        for (const { hora } of horarios(partes, [], passo, passo, 0)) {
          const s = um(servicos), ini = paraMin(hora), fim = ini + s.duracao;
          if (Math.random() > cheio || !horarios(partes, ocupados, s.duracao, passo, 0).some((h) => h.livre && h.hora === hora)) continue;
          ocupados.push([ini, fim]);
          const passou = i < 0 || (i === 0 && fim <= min);
          linhas.push([c.id, s.id, `${um(NOMES)} ${um(SOBRENOMES)}`, `${data}T${hora}`, s.duracao, s.preco, passou ? (Math.random() < 0.08 ? 'faltou' : 'concluido') : 'confirmado']);
        }
      }
    }
    // onde já existe uma reserva de verdade, o exemplo dá lugar
    const { rowCount } = await t.query(
      `insert into agendamentos (barbeiro_id, servico_id, cliente, telefone, inicio, fim, preco, status, codigo_hash)
       select b, s, c, $8, i::timestamp at time zone '${FUSO}', i::timestamp at time zone '${FUSO}' + make_interval(mins => d), p, st::status_agendamento, '\\x00'
       from unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::int[], $6::numeric[], $7::text[]) as x (b, s, c, i, d, p, st) on conflict do nothing`,
      [...Array.from({ length: 7 }, (_, k) => linhas.map((l) => l[k])), TELEFONE]);
    return rowCount ?? 0;
  });
  console.log(n ? `${n} agendamentos de exemplo na agenda` : 'Exemplos retirados');
} finally { await banco.end(); }
