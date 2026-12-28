'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Entra } from '@/components/ui/Movimento';
import { useCadastro } from '@/components/ui/Cadastro';
import { falaDuracao, reais } from '@/lib/tempo';

/** Medidas de cada foto e o quanto ela deita na linha. */
const FOTO = { maquina: [1500, 511, -6], tesoura: [1500, 641, -8], navalha: [1500, 524, 4], pincel: [1500, 551, -7], pente: [1500, 366, -5] } as const;

/** O cardápio: a linha escolhida abre e mostra a ferramenta daquele serviço. */
export function Servicos() {
  const { servicos } = useCadastro();
  const [ativo, setAtivo] = useState<string>(servicos[0]?.id ?? '');
  return (
    <section id="servicos" className="escuro bg-tinta px-margem py-secao text-white" data-fundo="escuro">
      <Entra><h2>O preço vem antes <br />da cadeira</h2></Entra>
      <ul className="mt-[clamp(40px,5vw,80px)]">
        {servicos.map((s, i) => {
          const [w, h, giro] = FOTO[s.ferramenta], aberto = ativo === s.id;
          return (
            <li key={s.id}>
              <Entra atraso={Math.min(i, 3) * 0.06}>
                <div className={`servico relative overflow-clip px-[clamp(0px,1.6vw,28px)] max-md:px-4 ${aberto ? 'aberta sobre-azul' : ''}`} data-ativo={aberto} onPointerEnter={(e) => e.pointerType === 'mouse' && setAtivo(s.id)}>
                  <h3 className="text-[clamp(1.625rem,3.5vw,3.5rem)]">
                    <button type="button" aria-expanded={aberto} aria-controls={`servico-${s.id}`} onClick={() => setAtivo(s.id)} onFocus={() => setAtivo(s.id)} className="grid w-full grid-cols-[1fr_auto] items-center gap-x-6 rounded-2xl py-[clamp(14px,1.35vw,22px)] text-left md:grid-cols-[1fr_7rem_9rem]">
                      <span>{s.nome}</span>
                      <span className="font-corpo text-lead font-medium tracking-normal tabular-nums max-md:hidden">{falaDuracao(s.duracao)}</span>
                      <span className="text-right tabular-nums">{reais(s.preco)}</span>
                    </button>
                  </h3>
                  <div id={`servico-${s.id}`} className="dobra">
                    <div>
                      <div className="pb-6 max-md:pt-[44vw] md:min-h-[clamp(150px,13vw,210px)]">
                        <p className="max-w-[23rem] text-base font-medium md:text-lead">{s.frase}<span className="md:hidden"> Leva {falaDuracao(s.duracao)}.</span></p>
                        <Link href={`/agendar?servico=${s.id}`} className="botao botao-1 mt-5 max-md:w-full">Agendar este</Link>
                      </div>
                    </div>
                  </div>
                  <img src={`/img/${s.ferramenta}.webp`} alt="" width={w} height={h} loading="lazy" style={{ '--giro': `${giro}deg` } as React.CSSProperties}
                    className="ferramenta pointer-events-none absolute max-md:top-[64px] max-md:left-[4%] max-md:w-[92%] md:right-[19rem] md:bottom-[clamp(6px,1.4vw,24px)] md:w-[min(43vw,640px)]" />
                </div>
              </Entra>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
