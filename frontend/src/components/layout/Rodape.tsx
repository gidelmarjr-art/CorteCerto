import Link from 'next/link';
import { contato } from '@/lib/dados';
import { linkInstagram, linkMapa, linkWhatsApp } from '@/lib/contato';

export function Rodape() {
  return (
    <footer className="escuro overflow-clip bg-tinta px-margem pt-16 text-white" data-fundo="escuro">
      <div className="flex flex-wrap items-start justify-between gap-x-16 gap-y-8">
        <p className="max-w-[24rem] text-lead">{contato.endereco.join(', ')}</p>
        <ul className="flex flex-wrap gap-x-8 gap-y-3 font-medium">
          {([[linkWhatsApp('Oi, CorteCerto!'), 'WhatsApp'], [linkInstagram, 'Instagram'], [linkMapa, 'Como chegar']] as const).map(([href, t]) => <li key={t}><a href={href} target="_blank" rel="noreferrer" className="transition-colors duration-150 hover:text-azul">{t}</a></li>)}
          <li><Link href="/painel" className="text-cinza2 transition-colors duration-150 hover:text-azul">Área do barbeiro</Link></li>
        </ul>
      </div>
      <p aria-hidden="true" className="-mb-[0.06em] mt-16 text-center font-titulo text-[18.6vw] leading-[0.8] font-bold tracking-[-0.05em] whitespace-nowrap select-none">CorteCerto</p>
    </footer>
  );
}
