'use client';
import { motion, useScroll, useTransform } from 'motion/react';
import Link from 'next/link';
import { useRef } from 'react';
import { Entra } from '@/components/ui/Movimento';

/** A máquina atravessa a faixa azul conforme a página rola. */
export function Convite() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end end'] });
  const x = useTransform(scrollYProgress, [0.1, 1], ['-46%', '0%']);
  return (
    <section ref={ref} className="sobre-azul overflow-clip bg-azul px-margem pt-[clamp(72px,8vw,128px)] pb-[clamp(56px,6vw,96px)]">
      <Entra className="flex flex-wrap items-end justify-between gap-x-12 gap-y-8">
        <h2>A próxima <br />cadeira é sua</h2>
        <Link href="/agendar" className="botao botao-1 min-h-16 px-10 text-lead max-md:w-full">Agendar horário</Link>
      </Entra>
      <motion.img style={{ x }} src="/img/maquina.webp" alt="" width={1500} height={511} loading="lazy" className="mt-[clamp(40px,5vw,80px)] -ml-margem w-[min(96vw,1500px)] max-w-none max-md:w-[128vw]" />
    </section>
  );
}
