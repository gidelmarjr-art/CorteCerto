/* Datas como texto "2026-12-28" e horas em minutos desde a meia-noite, sempre no horário de Brasília.
   Assim nada muda de dia por causa do fuso do aparelho de quem agenda. */
import type { Faixa, Funcionamento } from './tipos';

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'] as const;
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'] as const;
const dois = (n: number) => String(n).padStart(2, '0');

const relogio = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export function agora(): { data: string; min: number } {
  const p = Object.fromEntries(relogio.formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { data: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) };
}

const utc = (data: string) => new Date(`${data}T12:00:00Z`);
export const ehData = (t: string | null | undefined): t is string => !!t && /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(utc(t).getTime()) && utc(t).toISOString().startsWith(t);
export const somaDias = (data: string, n: number) => { const d = utc(data); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const diaDaSemana = (data: string) => utc(data).getUTCDay();
export const nomeDoDia = (dia: number) => DIAS[dia] ?? '';
/** "na segunda", "no sábado" */
export const naSemana = (dia: number) => `${dia === 0 || dia === 6 ? 'no' : 'na'} ${nomeDoDia(dia)}`;
export const numeroDoDia = (data: string) => utc(data).getUTCDate();
/** Das quantas às quantas a casa abre nessa data; null se não abre. */
export const expediente = (data: string, f: Funcionamento): Faixa => (f.fechados.includes(data) ? null : f.horarios[diaDaSemana(data)] ?? null);
const mes = (data: string) => MESES[utc(data).getUTCMonth()] ?? '';
export const mesCurto = (data: string) => mes(data).slice(0, 3);

/* Meses do calendário, como texto "2026-12" */
export const mesDe = (data: string) => data.slice(0, 7);
export const somaMeses = (m: string, n: number) => { const d = utc(`${m}-01`); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };
/** "janeiro de 2027" */
export const nomeDoMes = (m: string) => `${mes(`${m}-01`)} de ${m.slice(0, 4)}`;
/** As semanas que o mês ocupa, de domingo a sábado, com os dias vizinhos que as completam. */
export function semanasDoMes(m: string): string[][] {
  const um = `${m}-01`, inicio = somaDias(um, -diaDaSemana(um)), lista: string[][] = [];
  for (let i = 0; i < 6; i++) { const semana = Array.from({ length: 7 }, (_, k) => somaDias(inicio, i * 7 + k)); if (mesDe(semana[0] ?? '') <= m) lista.push(semana); }
  return lista;
}

/** 870 -> "14:30", o formato que vai para a API */
export const paraHora = (min: number) => `${dois(Math.floor(min / 60))}:${dois(min % 60)}`;
/** "14:30" -> 870; undefined se não for uma hora */
export const paraMin = (hora: string | null | undefined) => { const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hora ?? ''); return m ? Number(m[1]) * 60 + Number(m[2]) : undefined; };
/** 870 -> "14h30", como se fala */
export const falaHora = (min: number) => `${Math.floor(min / 60)}h${min % 60 ? dois(min % 60) : ''}`;
export const falaDuracao = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${min % 60 ? dois(min % 60) : ''}`);

/** "segunda, 28 de dezembro" */
export const dataLonga = (data: string) => `${nomeDoDia(diaDaSemana(data))}, ${numeroDoDia(data)} de ${mes(data)}`;
/** "hoje", "amanhã" ou "segunda" */
export function falaDia(data: string, hoje = agora().data) {
  if (data === hoje) return 'hoje';
  if (data === somaDias(hoje, 1)) return 'amanhã';
  return nomeDoDia(diaDaSemana(data));
}
/** "R$ 45" ou "R$ 49,90" */
export const reais = (v: number) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2 })}`;

export const semana = ({ horarios }: Funcionamento) => [1, 2, 3, 4, 5, 6, 0].map((dia) => {
  const f = horarios[dia];
  return { dia, nome: nomeDoDia(dia), texto: f ? `${falaHora(f[0])} às ${falaHora(f[1])}` : 'Fechado' };
});

/** Situação da casa agora. */
export function situacao(casa: Funcionamento): { aberto: boolean; texto: string; dia: number } {
  const { data, min } = agora(), dia = diaDaSemana(data), hoje = expediente(data, casa);
  if (hoje && min >= hoje[0] && min < hoje[1]) return { aberto: true, texto: `Aberto agora, até ${falaHora(hoje[1])}`, dia };
  if (hoje && min < hoje[0]) return { aberto: false, texto: `Fechado agora, abre às ${falaHora(hoje[0])}`, dia };
  // em recesso, a próxima abertura pode estar a semanas daqui: aí o dia da semana sozinho confunde
  for (let i = 1; i <= 90; i++) {
    const d = somaDias(data, i), f = expediente(d, casa);
    if (f) return { aberto: false, texto: `Fechado agora, abre ${i < 7 ? falaDia(d, data) : `em ${numeroDoDia(d)} de ${mes(d)}`} às ${falaHora(f[0])}`, dia };
  }
  return { aberto: false, texto: 'Fechado', dia };
}
