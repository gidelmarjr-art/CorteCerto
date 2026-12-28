/* Os limites de tentativas de login e de reservas. A contagem fica no banco porque a hospedagem pode ligar várias cópias do servidor, e todas precisam contar juntas. */
import { createHash, timingSafeEqual } from 'node:crypto';
import { normalizeIP, type FastifyRateLimitStoreCtor } from '@fastify/rate-limit';
import type { FastifyRequest } from 'fastify';
import type { Banco } from './banco.ts';
import { chaveDoSite } from './config.ts';
import { ErroApi } from './erros.ts';
import { resumo } from './senha.ts';

const CHAVE = 'x-cortecerto-chave', VISITANTE = 'x-cortecerto-visitante';
const primeiro = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** O site manda uma chave junto de cada pedido. Chave errada é configuração trocada: melhor avisar logo do que contar todo mundo como um visitante só. */
export async function conferirSite(req: FastifyRequest) {
  const veio = primeiro(req.headers[CHAVE]), certa = chaveDoSite();
  if (veio !== undefined && certa && !timingSafeEqual(resumo(veio), resumo(certa))) throw new ErroApi(403, 'O site e o servidor estão com chaves diferentes. Confira CHAVE_DO_SITE nos dois.');
}
/** Quem está do outro lado. O endereço informado só vale com a chave, já conferida acima; quem chama o servidor sem passar pelo site divide uma contagem só. */
export function quemPede(req: FastifyRequest): string {
  const visitante = primeiro(req.headers[VISITANTE]);
  if (!chaveDoSite() || req.headers[CHAVE] === undefined || !visitante) return 'direto';
  return normalizeIP(visitante, 64); // em IPv6, uma casa inteira tem o mesmo começo
}

export function contagemNoBanco(banco: Banco): FastifyRateLimitStoreCtor {
  return class Contagem {
    rota: string;
    constructor(opcoes: { routeInfo?: { method?: string | string[]; url?: string } }) { this.rota = `${opcoes.routeInfo?.method} ${opcoes.routeInfo?.url}`; }
    child(opcoes: object) { return new Contagem(opcoes); }
    incr(quem: string, pronto: (e: Error | null, r?: { current: number; ttl: number }) => void, janela: number) {
      // guarda um resumo, e não o endereço da pessoa
      const chave = createHash('sha256').update(`${chaveDoSite() ?? ''}|${this.rota}|${quem}`).digest();
      banco.query<{ quantas: number; falta: number }>(
        `insert into tentativas as t (chave, quantas, ate) values ($1, 1, now() + make_interval(secs => $2))
         on conflict (chave) do update set quantas = case when t.ate <= now() then 1 else t.quantas + 1 end, ate = case when t.ate <= now() then excluded.ate else t.ate end
         returning quantas, (extract(epoch from ate - now()) * 1000)::int as falta`, [chave, janela / 1000],
      ).then(({ rows: [r] }) => {
        pronto(null, { current: r!.quantas, ttl: r!.falta });
        if (r!.quantas === 1) banco.query('delete from tentativas where ate <= now()').catch(() => {}); // o que já venceu não serve para nada
      }, (e: Error) => pronto(e));
    }
  } as unknown as FastifyRateLimitStoreCtor;
}
