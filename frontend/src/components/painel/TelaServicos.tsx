'use client';
import { Opcoes } from '@/components/agendar/Opcoes';
import { criarItem, mudarItem } from '@/lib/api';
import { falaDuracao, reais } from '@/lib/tempo';
import type { Servico } from '@/lib/tipos';
import { usePainel } from './Contexto';
import { Barra, escreverPreco, faltando, Grupo, lerPreco, Lista, Texto, useFormulario } from './formulario';
import { Tela } from './Tela';

const DURACOES = [10, 15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 105, 120, 150, 180, 240];
const FERRAMENTAS = [['maquina', 'Máquina'], ['tesoura', 'Tesoura'], ['navalha', 'Navalha'], ['pincel', 'Pincel'], ['pente', 'Pente']] as const;

export function TelaServicos() {
  const { cadastro: { servicos } } = usePainel();
  return <Tela tabela="servicos" titulo="Serviços" novo="Novo serviço" itens={servicos} formulario={(s, aoCriar) => <Formulario servico={s} aoCriar={aoCriar} />}
    linha={(s) => ({ foto: <img src={`/img/${s.ferramenta}.webp`} alt="" className="w-16" />, sub: falaDuracao(s.duracao), valor: reais(s.preco) })} />;
}

function Formulario({ servico: s, aoCriar }: { servico: Servico | undefined; aoCriar: (id: string) => void }) {
  const { gravar, marcarSalvo } = usePainel(), chave = `servicos:${s?.id ?? 'novo'}`;
  const f = useFormulario({
    chave, inicial: { nome: s?.nome ?? '', preco: s ? escreverPreco(s.preco) : '', duracao: String(s?.duracao ?? 30), frase: s?.frase ?? '', ferramenta: s?.ferramenta ?? 'maquina' },
    conferir: (v) => ({ ...faltando(v, { nome: 'Escreva o nome do serviço.', frase: 'Conte em uma frase o que está incluído.' }), ...(lerPreco(v.preco) === undefined && { preco: 'Escreva o preço em reais, como 55 ou 49,90.' }) }),
    salvar: async (v) => {
      const dados = { ...v, preco: lerPreco(v.preco), duracao: Number(v.duracao) }, { resposta: { id } } = await gravar(() => (s ? mudarItem('servicos', s.id, dados) : criarItem('servicos', dados)));
      marcarSalvo(`servicos:${id}`); if (!s) aoCriar(id);
    },
  }), { v, muda, erros } = f;
  const preco = lerPreco(v.preco), duracoes = [...new Set([...DURACOES, Number(v.duracao)])].sort((a, b) => a - b);
  return (
    <form ref={f.form} onSubmit={f.enviar} noValidate>
      {/* a linha do cardápio, como fica aberta na página inicial */}
      <div aria-hidden="true" className="relative min-h-46 overflow-clip rounded-2xl bg-azul p-5">
        <div className="flex items-baseline justify-between gap-6 font-titulo text-[clamp(1.5rem,2.6vw,2.25rem)] leading-none font-bold tracking-[-0.035em]"><span className="min-w-0 break-words">{v.nome || 'Nome do serviço'}</span><span className="shrink-0 tabular-nums">{preco === undefined ? 'R$' : reais(preco)}</span></div>
        <p className="mt-3 max-w-[20rem] pb-24 font-medium sm:pb-4">{v.frase || 'O que está incluído.'} Leva {falaDuracao(Number(v.duracao))}.</p>
        <img src={`/img/${v.ferramenta}.webp`} alt="" className="absolute right-4 bottom-4 w-[min(16rem,52%)] -rotate-6" />
      </div>
      <Grupo>
        <Texto rotulo="Nome" valor={v.nome} aoMudar={(nome) => muda({ nome })} max={40} erro={erros.nome} className="sm:col-span-2" />
        <Texto rotulo="Preço" antes="R$" modo="decimal" valor={v.preco} aoMudar={(x) => muda({ preco: x })} max={10} erro={erros.preco} ajuda={s && 'Quem já marcou continua com o preço do dia da reserva.'} />
        <Lista rotulo="Duração" valor={v.duracao} aoMudar={(duracao) => muda({ duracao })} opcoes={duracoes.map((d) => [String(d), falaDuracao(d)])} ajuda="É o tempo que a cadeira fica ocupada." />
        <Texto rotulo="O que está incluído" linhas={2} valor={v.frase} aoMudar={(frase) => muda({ frase })} max={160} erro={erros.frase} className="sm:col-span-2" />
        <div className="sm:col-span-2">
          <p className="mb-1.5 font-semibold">Ferramenta que aparece ao lado</p>
          <Opcoes rotulo="Ferramenta que aparece ao lado" valor={v.ferramenta} aoEscolher={(ferramenta) => muda({ ferramenta })} itens={FERRAMENTAS.map(([id]) => ({ id }))} className="grid grid-cols-2 gap-2 sm:grid-cols-5" classeItem="escolha flex h-24 flex-col items-center justify-between px-3 py-3 text-peq font-medium"
            desenha={(id) => <><span className="grid flex-1 place-items-center"><img src={`/img/${id}.webp`} alt="" className="w-full max-w-28" /></span>{FERRAMENTAS.find(([x]) => x === id)?.[1]}</>} />
        </div>
      </Grupo>
      <div className="h-6" />
      <Barra f={f} criar={s ? undefined : 'Criar serviço'} />
    </form>
  );
}
