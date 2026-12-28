import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import type { Banco } from './banco.ts';
import type { Momento } from './tempo.ts';

/** O que cada grupo de rotas recebe. O relógio vem de fora para os testes escolherem o dia. */
export interface Contexto { banco: Banco; agora: () => Momento }
export type Rotas = FastifyPluginAsyncTypebox<Contexto>;
