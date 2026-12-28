import { enderecoFoto } from '@/lib/fotos';
import type { Produto } from '@/lib/tipos';

/** A foto do produto, do tamanho da moldura em volta. Sem fundo, ela aparece inteira; sem foto, entra a palavra do rótulo. */
export function FotoProduto({ produto: p, alt = '', className = '' }: { produto: Pick<Produto, 'foto' | 'solo' | 'curto'>; alt?: string; className?: string }) {
  if (!p.foto) return <span aria-hidden="true" className="foto-sem" ><span style={{ fontSize: `${Math.min(34, 118 / Math.max(3, p.curto.length))}cqw` }}>{p.curto}</span></span>;
  return <img src={enderecoFoto(p.foto)} alt={alt} width={880} height={1100} loading="lazy" className={`size-full ${p.foto === p.solo ? 'object-contain p-[9%]' : 'object-cover'} ${className}`} />;
}
