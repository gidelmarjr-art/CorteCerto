/* As regras de horário da casa. Primeiro o cálculo, que não conhece o banco; depois a leitura do que ele precisa.
   A mesma conta serve para mostrar os horários e para aceitar uma reserva. */
import type { Consulta } from './banco.ts';
import { diaDaSemana, diasEntre, FUSO, paraHora, paraMin, somaDias, type Momento } from './tempo.ts';

export type Faixa = readonly [ini: number, fim: number];
export interface Horario { hora: string; livre: boolean }
export interface Regras { passo: number; diasAbertos: number; antecedencia: number }
export interface Cadeira { id: string; folga: number | null; almoco: number }

const ALMOCO = 60;

/** O expediente do barbeiro no dia, sem o almoço. */
export function turnos(casa: Faixa | undefined, c: Cadeira, data: string): Faixa[] {
  if (!casa || c.folga === diaDaSemana(data)) return [];
  const [abre, fecha] = casa, partes: Faixa[] = [[abre, Math.min(c.almoco, fecha)], [Math.max(c.almoco + ALMOCO, abre), fecha]];
  return partes.filter(([ini, fim]) => fim > ini);
}

/** Livre é o começo em que o serviço inteiro cabe antes do almoço, do fechamento e do próximo cliente. */
export function horarios(partes: readonly Faixa[], ocupados: readonly Faixa[], dura: number, passo: number, minimo: number): Horario[] {
  return partes.flatMap(([ini, fim]) => Array.from({ length: Math.ceil((fim - ini) / passo) }, (_, i) => {
    const m = ini + i * passo;
    return { hora: paraHora(m), livre: m >= minimo && m + dura <= fim && !ocupados.some(([i, f]) => m < f && m + dura > i) };
  }));
}

export class Agenda {
  readonly regras: Regras;
  readonly agora: Momento;
  private readonly semana: Map<number, Faixa>;
  private readonly fechados: Set<string>;
  private readonly ocupados: Map<string, Faixa[]>;
  constructor(d: { regras: Regras; agora: Momento; semana: Map<number, Faixa>; fechados: Set<string>; ocupados: Map<string, Faixa[]> }) {
    this.regras = d.regras; this.agora = d.agora; this.semana = d.semana; this.fechados = d.fechados; this.ocupados = d.ocupados;
  }
  get ultimoDia() { return somaDias(this.agora.data, this.regras.diasAbertos); }
  /** Se um atendimento já marcado ainda cai dentro do expediente. */
  cabe(c: Cadeira, data: string, ini: number, dura: number): boolean {
    return !this.fechados.has(data) && turnos(this.semana.get(diaDaSemana(data)), c, data).some(([i, f]) => ini >= i && ini + dura <= f);
  }
  /** Os horários de uma cadeira num dia. Dia que já passou ou além do prazo não tem nenhum. */
  de(c: Cadeira, data: string, dura = this.regras.passo): Horario[] {
    if (data < this.agora.data || data > this.ultimoDia || this.fechados.has(data)) return [];
    // a antecedência pode passar da meia-noite: com 24 h, também amanhã só abre a partir desta hora
    const minimo = this.agora.min + this.regras.antecedencia - 1440 * diasEntre(this.agora.data, data);
    return horarios(turnos(this.semana.get(diaDaSemana(data)), c, data), this.ocupados.get(`${c.id} ${data}`) ?? [], dura, this.regras.passo, minimo);
  }
}

/** Lê o que a conta precisa entre dois dias. Um pedido só ao banco por assunto, não importa quantos dias. */
export async function lerAgenda(db: Consulta, agora: Momento, de = agora.data, ate?: string): Promise<Agenda> {
  const { rows: [r] } = await db.query<Regras>('select passo, dias_abertos as "diasAbertos", antecedencia from regras');
  if (!r) throw new Error('A tabela regras está vazia. Rode "npm run preparar".');
  const fim = ate ?? somaDias(agora.data, r.diasAbertos);
  const semana = await db.query<{ dia: number; abre: string; fecha: string }>('select dia, abre::text, fecha::text from funcionamento');
  const fechados = await db.query<{ data: string }>('select data::text from dias_fechados where data between $1 and $2', [de, fim]);
  const marcados = await db.query<{ chave: string; ini: string; dura: number }>(
    `select barbeiro_id || to_char(inicio at time zone $3, ' YYYY-MM-DD') as chave, to_char(inicio at time zone $3, 'HH24:MI') as ini, (extract(epoch from fim - inicio) / 60)::int as dura
     from agendamentos where status <> 'cancelado' and inicio >= $1::date::timestamp at time zone $3 and inicio < ($2::date + 1)::timestamp at time zone $3`, [de, fim, FUSO]);
  const ocupados = new Map<string, Faixa[]>();
  for (const m of marcados.rows) { const ini = paraMin(m.ini), lista = ocupados.get(m.chave) ?? []; lista.push([ini, ini + m.dura]); ocupados.set(m.chave, lista); }
  return new Agenda({ regras: r, agora, semana: new Map(semana.rows.map((s) => [s.dia, [paraMin(s.abre), paraMin(s.fecha)]])), fechados: new Set(fechados.rows.map((f) => f.data)), ocupados });
}
