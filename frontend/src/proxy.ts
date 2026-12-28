/* O navegador só conversa com o site, que repassa ao back end tudo o que chega em /api. Assim o login do painel fica num cookie deste endereço. */
import { NextResponse, type NextRequest } from 'next/server';
import { API, CHAVE } from './lib/endereco';

export const config = { matcher: '/api/:caminho*' };

export function proxy(req: NextRequest) {
  const headers = new Headers(req.headers);
  // o que o navegador mandar com estes nomes não vale: quem diz de onde veio o pedido é o site
  headers.delete('x-cortecerto-chave');
  headers.delete('x-cortecerto-visitante');
  // o último endereço é o que a hospedagem viu; os anteriores qualquer um escreve
  const visitante = req.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim();
  if (CHAVE) headers.set('x-cortecerto-chave', CHAVE);
  if (CHAVE && visitante) headers.set('x-cortecerto-visitante', visitante);
  return NextResponse.rewrite(`${API}${req.nextUrl.pathname.slice('/api'.length) || '/'}${req.nextUrl.search}`, { request: { headers } });
}
