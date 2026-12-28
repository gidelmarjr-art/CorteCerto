/* Faz o papel do backend enquanto ele não existe: gera os horários, guarda os agendamentos no navegador
   e recusa conflito. Só lib/api.ts usa este arquivo; com o backend pronto, ele pode ser apagado. */
import { antecedencia, barbeiros, diasAbertos, passo, servicos, type Barbeiro } from './dados';
import { agora, diaDaSemana, ehData, expediente, paraHora, paraMin, somaDias } from './tempo';
import { ErroApi, type Agendamento, type Horario, type NovoAgendamento, type Status, type Vagas } from './tipos';

const CHAVE = 'cortecerto.agenda';
interface Guardado { novos: Agendamento[]; status: Record<string, Status> }

function ler(): Guardado {
  try {
    const g = JSON.parse(localStorage.getItem(CHAVE) ?? '') as Partial<Guardado>;
    return { novos: Array.isArray(g.novos) ? g.novos : [], status: g.status ?? {} };
  } catch { return { novos: [], status: {} }; }
}
function gravar(g: Guardado) {
  // sem espaço ou em aba anônima restrita: o agendamento não pode parecer salvo
  try { localStorage.setItem(CHAVE, JSON.stringify(g)); } catch { throw new ErroApi(503, 'Não foi possível salvar neste navegador.'); }
}

const duracaoDe = (id: string) => servicos.find((s) => s.id === id)?.duracao ?? passo;
const achaBarbeiro = (id: string) => { const b = barbeiros.find((x) => x.id === id); if (!b) throw new ErroApi(404, 'Barbeiro não encontrado.'); return b; };
const minutoDe = (a: Agendamento) => paraMin(a.inicio.slice(11)) ?? 0;

/** Expediente do barbeiro no dia, sem o almoço. */
function turnos(b: Barbeiro, data: string): [number, number][] {
  const f = expediente(data);
  if (!f || b.folga === diaDaSemana(data)) return [];
  return [[f[0], b.almoco], [b.almoco + 60, f[1]]];
}

/* ---------- Clientes de exemplo ---------- sempre os mesmos para o mesmo dia e barbeiro */
const NOMES = ['Caio', 'Bruno', 'Igor', 'Davi', 'Lucas', 'André', 'Hugo', 'Vitor', 'Jonas', 'Enzo', 'Miguel', 'Alan', 'Otávio', 'Samuel', 'Breno', 'Ivo', 'Leandro', 'Ruan', 'Gael', 'Yuri', 'Tiago', 'Marcos', 'Pedro', 'Renan'] as const;
const SOBRENOMES = ['Prado', 'Sales', 'Matos', 'Rocha', 'Pinho', 'Luz', 'Leal', 'Brito', 'Reis', 'Farias', 'Paz', 'Couto', 'Dias', 'Góes', 'Maia', 'Castro', 'Sá', 'Nunes', 'Torres', 'Melo', 'Lira', 'Vaz', 'Serra', 'Pires'] as const;
/** 48 pessoas; cada barbeiro tem as suas 12, então ninguém aparece em duas cadeiras no mesmo dia */
const pessoa = (barbeiro: number, n: number) => { const i = barbeiro * 12 + (n % 12); return `${NOMES[i % 24]} ${SOBRENOMES[(i * 7 + Math.floor(i / 24) * 5) % 24]}`; };
const PREFERE: Record<string, readonly string[]> = { rafa: ['degrade', 'degrade', 'completo', 'pezinho'], teo: ['tesoura', 'tesoura', 'completo', 'degrade'], duda: ['navalha', 'toalha', 'toalha', 'completo'], nando: ['tesoura', 'degrade', 'degrade', 'pezinho'] };
function sorteio(texto: string) {
  let s = 2166136261;
  for (const c of texto) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
  return () => { s = Math.imul(s ^ (s >>> 15), 2246822507); s = Math.imul(s ^ (s >>> 13), 3266489909); return ((s ^= s >>> 16) >>> 0) / 4294967296; };
}
function exemplos(b: Barbeiro, data: string): Agendamento[] {
  const r = sorteio(`${b.id}${data}`), { data: hoje, min } = agora(), cheio = data <= hoje ? 0.72 : data <= somaDias(hoje, 2) ? 0.56 : data <= somaDias(hoje, 14) ? 0.34 : 0.16, lista: Agendamento[] = [], cadeira = barbeiros.indexOf(b);
  let vez = Math.floor(r() * 12);
  for (const [ini, fim] of turnos(b, data)) for (let m = ini; m < fim;) {
    const servicoId = PREFERE[b.id]?.[Math.floor(r() * 4)] ?? 'degrade', d = duracaoDe(servicoId), ocupa = r() < cheio, falta = r() < 0.08;
    if (!ocupa || m + d > fim) { m += passo; continue; }
    const passou = data < hoje || (data === hoje && m + d <= min);
    lista.push({ id: `ex-${b.id}-${data}-${m}`, barbeiroId: b.id, servicoId, cliente: pessoa(cadeira, vez++), telefone: '(00) 00000-0000', inicio: `${data}T${paraHora(m)}`, status: passou ? (falta ? 'faltou' : 'concluido') : 'confirmado' });
    m += Math.ceil(d / passo) * passo;
  }
  return lista;
}

export function agendamentos(barbeiroId: string, data: string): Agendamento[] {
  const g = ler();
  return [...exemplos(achaBarbeiro(barbeiroId), data), ...g.novos.filter((a) => a.barbeiroId === barbeiroId && a.inicio.startsWith(data))]
    .map((a) => ({ ...a, status: g.status[a.id] ?? a.status }))
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
}

/** Regra da casa: dentro do expediente, com tempo para o serviço inteiro e sem encostar em outro atendimento. */
export function horariosDe(barbeiroId: string, data: string, servicoId?: string): Horario[] {
  const b = achaBarbeiro(barbeiroId), { data: hoje, min } = agora();
  if (!ehData(data) || data < hoje || data > somaDias(hoje, diasAbertos)) return [];
  const dura = servicoId ? duracaoDe(servicoId) : passo;
  const ocupados = agendamentos(barbeiroId, data).filter((a) => a.status !== 'cancelado').map((a) => [minutoDe(a), minutoDe(a) + duracaoDe(a.servicoId)] as const);
  return turnos(b, data).flatMap(([ini, fim]) => {
    const lista: Horario[] = [];
    for (let m = ini; m < fim; m += passo) {
      const cedo = data === hoje && m < min + antecedencia;
      lista.push({ hora: paraHora(m), livre: !cedo && m + dura <= fim && !ocupados.some(([i, f]) => m < f && m + dura > i) });
    }
    return lista;
  });
}

/** Tudo o que está livre, de hoje até o último dia aberto. Sem barbeiro, cada dia começa por uma cadeira diferente. */
export function vagas(servicoId?: string, barbeiroId?: string): Vagas {
  const { data: hoje } = agora(), quem = barbeiroId ? [achaBarbeiro(barbeiroId)] : barbeiros, v: Vagas = {};
  for (let i = 0; i <= diasAbertos; i++) {
    const data = somaDias(hoje, i), dia: Record<string, string> = {};
    for (const b of [...quem.slice(i % quem.length), ...quem.slice(0, i % quem.length)]) for (const h of horariosDe(b.id, data, servicoId)) if (h.livre) dia[h.hora] ??= b.id;
    v[data] = Object.fromEntries(Object.entries(dia).sort(([a], [b]) => a.localeCompare(b)));
  }
  return v;
}

/** Confere de novo na hora de salvar: o horário pode ter sido preenchido depois que a tela abriu. */
export function criar(n: NovoAgendamento): Agendamento {
  const nome = n.cliente.trim(), digitos = n.telefone.replace(/\D/g, '');
  if (nome.length < 2 || digitos.length < 10 || digitos.length > 13) throw new ErroApi(422, 'Confira o nome e o telefone.');
  if (!servicos.some((s) => s.id === n.servicoId)) throw new ErroApi(422, 'Serviço não encontrado.');
  const [data = '', hora = ''] = n.inicio.split('T');
  if (!horariosDe(n.barbeiroId, data, n.servicoId).some((x) => x.hora === hora && x.livre)) throw new ErroApi(409, 'Esse horário acabou de ser preenchido.');
  const novo: Agendamento = { ...n, cliente: nome, id: crypto.randomUUID(), status: 'confirmado' }, g = ler();
  g.novos.push(novo);
  gravar(g);
  return novo;
}

export function mudar(id: string, status: Status) {
  const g = ler();
  if (!id.startsWith('ex-') && !g.novos.some((a) => a.id === id)) throw new ErroApi(404, 'Agendamento não encontrado.');
  g.status[id] = status;
  gravar(g);
}
export { CHAVE };
