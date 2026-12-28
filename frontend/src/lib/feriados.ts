/* Os feriados nacionais, para o dono só escolher em quais a casa fecha. Os da cidade ele acrescenta à mão. */
import { somaDias } from './tempo';

export interface Feriado { data: string; ate: string; nome: string }
const FIXOS = [['01-01', 'Ano-Novo'], ['04-21', 'Tiradentes'], ['05-01', 'Dia do Trabalho'], ['09-07', 'Independência'], ['10-12', 'Nossa Senhora Aparecida'], ['11-02', 'Finados'], ['11-15', 'Proclamação da República'], ['11-20', 'Consciência Negra'], ['12-25', 'Natal']] as const;

/** Domingo de Páscoa, pelo cálculo de Meeus. Carnaval, Sexta-feira Santa e Corpus Christi dependem dele. */
export function pascoa(ano: number): string {
  const n = Math.trunc, a = ano % 19, b = n(ano / 100), c = ano % 100, h = (19 * a + b - n(b / 4) - n((b - n((b + 8) / 25) + 1) / 3) + 15) % 30, l = (32 + 2 * (b % 4) + 2 * n(c / 4) - h - (c % 4)) % 7, x = h + l - 7 * n((a + 11 * h + 22 * l) / 451) + 114;
  return `${ano}-${String(n(x / 31)).padStart(2, '0')}-${String((x % 31) + 1).padStart(2, '0')}`;
}
export function feriadosEntre(de: string, ate: string): Feriado[] {
  const lista: Feriado[] = [];
  for (let ano = Number(de.slice(0, 4)); ano <= Number(ate.slice(0, 4)); ano++) {
    const p = pascoa(ano), sexta = somaDias(p, -2), corpus = somaDias(p, 60);
    lista.push(...FIXOS.map(([d, nome]) => ({ data: `${ano}-${d}`, ate: `${ano}-${d}`, nome })), { data: somaDias(p, -48), ate: somaDias(p, -47), nome: 'Carnaval' }, { data: sexta, ate: sexta, nome: 'Sexta-feira Santa' }, { data: corpus, ate: corpus, nome: 'Corpus Christi' });
  }
  return lista.filter((f) => f.data >= de && f.data <= ate).sort((x, y) => x.data.localeCompare(y.data));
}
