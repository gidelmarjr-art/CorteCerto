import { Entra } from '@/components/ui/Movimento';

export function Promessa() {
  return (
    <section className="sobre-azul bg-azul px-margem py-secao text-center">
      <Entra><h2>Hora marcada <br />é hora cumprida</h2></Entra>
      <Entra atraso={0.08}><p className="mx-auto mt-7 max-w-[36rem] text-lead text-balance">Quem escolhe o barbeiro e o minuto é você. O horário fica no seu nome e a cadeira espera pronta.</p></Entra>
    </section>
  );
}
