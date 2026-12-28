/* Datas como texto "2026-12-28" e horas em minutos desde a meia-noite, sempre no horário de Brasília,
   como no site. O servidor pode estar em qualquer fuso. */
export const FUSO = 'America/Sao_Paulo';
export interface Momento { data: string; min: number }

const relogio = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export function agora(): Momento {
  const p = Object.fromEntries(relogio.formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { data: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) };
}

const utc = (data: string) => new Date(`${data}T12:00:00Z`);
/** Recusa também datas que não existem, como 2027-02-30. */
export const ehData = (t: string) => /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(utc(t).getTime()) && utc(t).toISOString().startsWith(t);
export const somaDias = (data: string, n: number) => { const d = utc(data); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const diasEntre = (de: string, ate: string) => Math.round((utc(ate).getTime() - utc(de).getTime()) / 86_400_000);
export const diaDaSemana = (data: string) => utc(data).getUTCDay();

const dois = (n: number) => String(n).padStart(2, '0');
/** 870 -> "14:30" */
export const paraHora = (min: number) => `${dois(Math.floor(min / 60))}:${dois(min % 60)}`;
/** "14:30" ou "14:30:00" -> 870 */
export const paraMin = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
