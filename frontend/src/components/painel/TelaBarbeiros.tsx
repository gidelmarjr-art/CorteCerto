'use client';
import { criarItem, mudarItem } from '@/lib/api';
import { enderecoFoto } from '@/lib/fotos';
import { falaHora, naSemana, nomeDoDia } from '@/lib/tempo';
import { queCabe } from '@/lib/texto';
import type { Barbeiro } from '@/lib/tipos';
import { usePainel } from './Contexto';
import { Barra, BotaoFoto, faltando, Grupo, Lista, Texto, useFormulario } from './formulario';
import { Tela } from './Tela';

const ALMOCOS = Array.from({ length: 13 }, (_, i) => 600 + i * 30);
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function TelaBarbeiros() {
  const { cadastro: { barbeiros } } = usePainel();
  return <Tela tabela="barbeiros" titulo="Barbeiros" novo="Novo barbeiro" itens={barbeiros} formulario={(b, aoCriar) => <Formulario barbeiro={b} aoCriar={aoCriar} />}
    linha={(b) => ({ foto: b.foto ? <img src={enderecoFoto(b.foto)} alt="" className={b.recorte ? 'w-15 self-end' : 'size-full object-cover'} /> : <span className="font-titulo text-[1.5rem] font-bold">{b.nome.charAt(0)}</span>, sub: `${b.especialidade}, ${b.folga === null ? 'sem folga fixa' : `folga ${naSemana(b.folga)}`}` })} />;
}

function Formulario({ barbeiro: b, aoCriar }: { barbeiro: Barbeiro | undefined; aoCriar: (id: string) => void }) {
  const { cadastro: { produtos, servicos }, gravar, marcarSalvo } = usePainel(), chave = `barbeiros:${b?.id ?? 'novo'}`;
  const f = useFormulario({
    chave,
    inicial: {
      nome: b?.nome ?? '', especialidade: b?.especialidade ?? '', folga: String(b?.folga ?? 'nenhuma'), almoco: String(b?.almoco ?? 720), foto: b?.foto ?? null, recorte: b?.recorte ?? false, imagem: b?.corte.imagem ?? '',
      corte: b?.corte.nome ?? '', detalhe: b?.corte.detalhe ?? '', servico: b?.corte.servico ?? '', produto: b?.favorito.produto ?? '', motivo: b?.favorito.motivo ?? '',
    },
    conferir: (v) => ({
      ...faltando(v, { nome: 'Escreva o nome.', especialidade: 'Escreva a especialidade.', corte: 'Dê um nome ao corte.', detalhe: 'Explique o corte em uma ou duas frases.', motivo: 'Conte por que é o favorito.' }),
      ...(!servicos.some((s) => s.ativo && s.id === v.servico) && { servico: 'Escolha um serviço.' }), ...(!produtos.some((p) => p.ativo && p.id === v.produto) && { produto: 'Escolha um produto.' }),
    }),
    salvar: async (v) => {
      const dados = { nome: v.nome, especialidade: v.especialidade, folga: v.folga === 'nenhuma' ? null : Number(v.folga), almoco: Number(v.almoco), foto: v.foto, recorte: v.recorte, corte: { nome: v.corte, detalhe: v.detalhe, imagem: v.imagem.trim() || `Foto de ${v.nome.trim()}`, servico: v.servico }, favorito: { produto: v.produto, motivo: v.motivo } };
      const { resposta: { id } } = await gravar(() => (b ? mudarItem('barbeiros', b.id, dados) : criarItem('barbeiros', dados)));
      marcarSalvo(`barbeiros:${id}`); if (!b) aoCriar(id);
    },
  }), { v, muda, erros } = f;
  const almocos = [...new Set([...ALMOCOS, Number(v.almoco)])].sort((x, y) => x - y);
  return (
    <form ref={f.form} onSubmit={f.enviar} noValidate>
      <div className="grid grid-cols-[minmax(0,1fr)] items-end gap-5 sm:grid-cols-[minmax(0,22rem)_minmax(13rem,1fr)]">
        {/* o painel do barbeiro na página inicial, em miniatura */}
        <div aria-hidden="true" className="relative flex h-60 items-center overflow-clip rounded-2xl bg-azul">
          {v.foto && <img src={enderecoFoto(v.foto)} alt="" className={v.recorte ? 'absolute bottom-0 -left-[12%] w-[72%]' : 'absolute inset-y-0 left-0 h-full w-[46%] object-cover'} />}
          <div className={`@container relative min-w-0 ${v.foto ? 'ml-[52%] w-[calc(48%-1rem)]' : 'mx-5 w-full'}`}><p className="truncate font-titulo leading-tight font-bold tracking-[-0.035em]" style={queCabe(v.nome, '1.75rem')}>{v.nome || 'Nome'}</p><p className="truncate font-semibold">{v.especialidade || 'Especialidade'}</p><p className="mt-2 line-clamp-3 text-peq">{v.corte || 'Nome do corte'}</p></div>
        </div>
        <BotaoFoto tem={!!v.foto} aoTrocar={({ foto, recorte }) => muda({ foto, recorte, imagem: '' })} aoTirar={() => muda({ foto: null, recorte: false, imagem: '' })} />
      </div>
      <Grupo titulo="Quem é">
        <Texto rotulo="Nome" valor={v.nome} aoMudar={(nome) => muda({ nome })} max={20} erro={erros.nome} ajuda="Como os clientes chamam." />
        <Texto rotulo="Especialidade" valor={v.especialidade} aoMudar={(especialidade) => muda({ especialidade })} max={30} erro={erros.especialidade} />
        {v.foto && <Texto rotulo="Descrição da foto" valor={v.imagem} aoMudar={(imagem) => muda({ imagem })} max={160} ajuda="Lida em voz alta para quem não enxerga a tela." className="sm:col-span-2" />}
      </Grupo>
      <Grupo titulo="Agenda">
        <Lista rotulo="Folga" valor={v.folga} aoMudar={(folga) => muda({ folga })} opcoes={[['nenhuma', 'Sem folga fixa'], ...[1, 2, 3, 4, 5, 6, 0].map((d) => [String(d), maiuscula(nomeDoDia(d))] as const)]} />
        <Lista rotulo="Almoço" valor={v.almoco} aoMudar={(almoco) => muda({ almoco })} opcoes={almocos.map((m) => [String(m), `${falaHora(m)} às ${falaHora(m + 60)}`])} />
      </Grupo>
      <Grupo titulo="Corte na página inicial">
        <Texto rotulo="Nome do corte" valor={v.corte} aoMudar={(corte) => muda({ corte })} max={60} erro={erros.corte} />
        <Lista rotulo="Serviço que o botão agenda" valor={v.servico} aoMudar={(servico) => muda({ servico })} opcoes={servicos.filter((s) => s.ativo).map((s) => [s.id, s.nome])} erro={erros.servico} />
        <Texto rotulo="Como é feito" linhas={2} valor={v.detalhe} aoMudar={(detalhe) => muda({ detalhe })} max={200} erro={erros.detalhe} className="sm:col-span-2" />
      </Grupo>
      <Grupo titulo="Produto favorito">
        <Lista rotulo="Produto" valor={v.produto} aoMudar={(produto) => muda({ produto })} opcoes={produtos.filter((p) => p.ativo).map((p) => [p.id, p.nome])} erro={erros.produto} />
        <Texto rotulo="Por que é o favorito" valor={v.motivo} aoMudar={(motivo) => muda({ motivo })} max={120} erro={erros.motivo} />
      </Grupo>
      <div className="h-6" />
      <Barra f={f} criar={b ? undefined : 'Criar barbeiro'} />
    </form>
  );
}
