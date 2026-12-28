'use client';
import { motion, useScroll, useTransform } from 'motion/react';
import { useRef } from 'react';
import { Entra } from '@/components/ui/Movimento';

const FATOS = [
  ['Tesoura, pente e máquina', 'Passam pelo vidro azul entre um cliente e outro.'],
  ['Lâmina da navalha', 'Sempre nova. A embalagem é aberta na sua frente.'],
  ['Toalha e capa', 'Uma por pessoa, lavadas no mesmo dia.'],
] as const;

/** O vidro de desinfetante do balcão: de onde vem a cor da casa. */
export function Casa() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], ['9%', '-9%']);
  return (
    <section ref={ref} id="casa" className="escuro overflow-clip bg-tinta px-margem py-[clamp(64px,6vw,96px)] text-white" data-fundo="escuro">
      <div className="grid items-center gap-x-[6vw] gap-y-12 md:grid-cols-[minmax(0,0.82fr)_minmax(0,1fr)]">
        <motion.div style={{ y }} className="flex justify-center">
          <img src="/img/vidro.webp" alt="Vidro de desinfetante azul com tampa de aço, um pente e uma tesoura mergulhados" width={1100} height={1817} loading="lazy" className="h-[min(92svh,860px)] w-auto max-md:h-[108vw]" />
        </motion.div>
        <div>
          <Entra><h2>Do vidro azul <br />para o corte</h2></Entra>
          <dl className="mt-[clamp(32px,4vw,64px)] grid gap-8">
            {FATOS.map(([t, d], i) => (
              <Entra key={t} atraso={i * 0.08}>
                <dt className="font-titulo text-h3 font-bold tracking-[-0.035em] text-azul">{t}</dt>
                <dd className="mt-2 max-w-[30rem] text-lead">{d}</dd>
              </Entra>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
