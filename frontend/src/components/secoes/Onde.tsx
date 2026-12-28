import { Entra } from '@/components/ui/Movimento';
import { Horarios, Situacao } from '@/components/ui/Situacao';
import { linkMapa, linkWhatsApp } from '@/lib/contato';
import { contato } from '@/lib/dados';

export function Onde() {
  return (
    <section id="onde" className="px-margem pt-secao">
      <div className="grid gap-x-[6vw] gap-y-12 md:grid-cols-2">
        <Entra>
          <h2>Onde <br />e quando</h2>
          <p className="mt-8 text-lead">{contato.endereco[0]}<br />{contato.endereco[1]}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href={linkMapa} target="_blank" rel="noreferrer" className="botao botao-1">Traçar rota</a>
            <a href={linkWhatsApp('Oi, CorteCerto! Tenho uma dúvida.')} target="_blank" rel="noreferrer" className="botao botao-2">Chamar no WhatsApp</a>
          </div>
        </Entra>
        <Entra atraso={0.08} className="rounded-painel bg-gelo2 p-[clamp(20px,2.6vw,40px)]">
          <Situacao className="mb-4 text-lead" />
          <Horarios />
        </Entra>
      </div>
    </section>
  );
}
