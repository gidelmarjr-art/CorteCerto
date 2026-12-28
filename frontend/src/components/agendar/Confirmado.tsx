'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Marca } from '@/components/ui/Marca';
import { mudarStatus } from '@/lib/api';
import { linkMapa, linkWhatsApp } from '@/lib/contato';
import { barbeiros, contato, servicos } from '@/lib/dados';
import { dataLonga, falaHora, paraMin, reais } from '@/lib/tempo';
import type { Agendamento } from '@/lib/tipos';

/** Evento de calendário, no horário de Brasília. */
function calendario(a: Agendamento, titulo: string, duracao: number) {
  const cru = (d: Date) => `${d.toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`, ini = new Date(`${a.inicio}:00-03:00`);
  const limpo = (t: string) => t.replace(/([\\;,])/g, '\\$1');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CorteCerto//PT-BR', 'BEGIN:VEVENT', `UID:${a.id}@cortecerto`, `DTSTAMP:${cru(new Date())}`, `DTSTART:${cru(ini)}`, `DTEND:${cru(new Date(ini.getTime() + duracao * 60_000))}`, `SUMMARY:${limpo(titulo)}`, `LOCATION:${limpo(contato.endereco.join(', '))}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}

export function Confirmado({ agendamento: a, aoRecomecar }: { agendamento: Agendamento; aoRecomecar: () => void }) {
  const [etapa, setEtapa] = useState<'feito' | 'pergunta' | 'cancelando' | 'cancelado'>('feito');
  const [erro, setErro] = useState('');
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => titulo.current?.focus(), [etapa === 'cancelado']);

  const s = servicos.find((x) => x.id === a.servicoId), b = barbeiros.find((x) => x.id === a.barbeiroId);
  if (!s || !b) return null;
  const [data = '', hora = ''] = a.inicio.split('T'), min = paraMin(hora) ?? 0, resumo = `${s.nome} com ${b.nome}`;

  const baixar = () => {
    const url = URL.createObjectURL(new Blob([calendario(a, `${resumo}, CorteCerto`, s.duracao)], { type: 'text/calendar' })), link = document.createElement('a');
    link.href = url; link.download = 'cortecerto.ics'; link.click();
    URL.revokeObjectURL(url);
  };
  const cancelar = async () => {
    setEtapa('cancelando'); setErro('');
    try { await mudarStatus(a.id, 'cancelado'); setEtapa('cancelado'); } catch { setErro('Não deu para cancelar agora. Tente de novo.'); setEtapa('pergunta'); }
  };

  if (etapa === 'cancelado') return (
    <div className="flex min-h-[calc(100svh-4.5rem)] flex-col items-start justify-center px-margem py-20">
      <h1 ref={titulo} tabIndex={-1} className="text-h2 outline-none">Horário cancelado</h1>
      <p className="mt-6 max-w-[32rem] text-lead">A cadeira de {b.nome} voltou para a agenda. Quando quiser, é só marcar de novo.</p>
      <div className="mt-8 flex flex-wrap gap-3"><button type="button" onClick={aoRecomecar} className="botao botao-1">Marcar outro horário</button><Link href="/" className="botao botao-2">Voltar ao site</Link></div>
    </div>
  );
  return (
    <div className="sobre-azul min-h-[calc(100svh-4.5rem)] bg-azul px-margem py-[clamp(40px,5vw,80px)]">
      <div className="mx-auto grid max-w-[1360px] items-center gap-x-[6vw] gap-y-12 md:grid-cols-[1fr_minmax(0,27rem)]">
        <div>
          <Marca animada className="size-[clamp(120px,17vw,260px)]" />
          <h1 ref={titulo} tabIndex={-1} className="mt-6 text-h2 outline-none">Cadeira <br />reservada</h1>
          <p className="mt-6 max-w-[30rem] text-lead">{a.cliente.split(' ')[0]}, esperamos você {dataLonga(data)}, às {falaHora(min)}. Chegue com 5 minutos de folga.</p>
        </div>
        <div className="escuro rounded-painel bg-tinta p-[clamp(22px,2.4vw,34px)] text-white">
          <dl className="grid gap-5">
            {([['Serviço', s.nome], ['Com', b.nome], ['Quando', `${dataLonga(data)}, das ${falaHora(min)} às ${falaHora(min + s.duracao)}`], ['Onde', contato.endereco.join(', ')], ['Valor', `${reais(s.preco)}, na barbearia`]] as const).map(([t, v]) => (
              <div key={t}><dt className="text-cinza2">{t}</dt><dd className="text-lead font-semibold first-letter:uppercase">{v}</dd></div>
            ))}
          </dl>
          <div className="mt-8 grid gap-2.5">
            <button type="button" onClick={baixar} className="botao bg-azul text-tinta hover:bg-azul2">Pôr no calendário</button>
            <div className="grid grid-cols-2 gap-2.5">
              <a href={linkWhatsApp(`Oi, CorteCerto! Reservei ${resumo}, ${dataLonga(data)}, às ${falaHora(min)}. Nome: ${a.cliente}.`)} target="_blank" rel="noreferrer" className="botao botao-2 px-4">WhatsApp</a>
              <a href={linkMapa} target="_blank" rel="noreferrer" className="botao botao-2 px-4">Traçar rota</a>
            </div>
            {etapa === 'feito' ? <button type="button" onClick={() => setEtapa('pergunta')} className="mt-2 min-h-11 rounded-full font-medium text-cinza2 transition-colors duration-150 hover:text-white">Cancelar horário</button> : (
              <div className="mt-3 rounded-2xl bg-tinta2 p-5" role="group" aria-label="Cancelar horário">
                <p className="font-semibold">Cancelar mesmo? A vaga abre para outra pessoa.</p>
                <div className="mt-4 grid grid-cols-2 gap-2.5"><button type="button" onClick={cancelar} disabled={etapa === 'cancelando'} className="botao min-h-11 bg-white px-4 text-tinta">{etapa === 'cancelando' ? 'Cancelando' : 'Cancelar'}</button><button type="button" autoFocus onClick={() => setEtapa('feito')} className="botao botao-2 min-h-11 px-4">Manter</button></div>
                {erro && <p role="alert" className="mt-3 text-azul2">{erro}</p>}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
