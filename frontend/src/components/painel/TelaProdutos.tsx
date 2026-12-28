'use client';
import { Opcoes } from '@/components/agendar/Opcoes';
import { FotoProduto } from '@/components/produtos/FotoProduto';
import { criarItem, mudarItem } from '@/lib/api';
import { fios } from '@/lib/dados';
import { enderecoFoto } from '@/lib/fotos';
import { reais } from '@/lib/tempo';
import type { Fio, Produto } from '@/lib/tipos';
import { usePainel } from './Contexto';
import { Barra, BotaoFoto, escreverPreco, faltando, Grupo, lerPreco, Texto, useFormulario } from './formulario';
import { Tela } from './Tela';

const FUNDOS = [['azul', 'Azul', 'bg-azul'], ['claro', 'Claro', 'bg-gelo2'], ['escuro', 'Escuro', 'bg-tinta']] as const;
const LETRA = { azul: 'text-white', claro: 'text-tinta', escuro: 'text-azul' } as const;
/** "Óleo de barba" -> "Óleo": a sugestão para o nome gigante do celular */
const primeira = (nome: string) => (nome.trim().split(/\s+/).find((p) => p.length > 2) ?? nome.trim()).slice(0, 10);

export function TelaProdutos() {
  const { cadastro: { produtos } } = usePainel();
  return <Tela tabela="produtos" titulo="Produtos" novo="Novo produto" itens={produtos} formulario={(p, aoCriar) => <Formulario produto={p} aoCriar={aoCriar} />} linha={(p) => ({ foto: p.solo ? <img src={enderecoFoto(p.solo)} alt="" className="size-full object-contain p-1" /> : <FotoProduto produto={p} />, sub: p.medida, valor: reais(p.preco) })} />;
}

function Formulario({ produto: p, aoCriar }: { produto: Produto | undefined; aoCriar: (id: string) => void }) {
  const { gravar, marcarSalvo } = usePainel(), chave = `produtos:${p?.id ?? 'novo'}`;
  const f = useFormulario({
    chave,
    inicial: { nome: p?.nome ?? '', preco: p ? escreverPreco(p.preco) : '', medida: p?.medida ?? '', frase: p?.frase ?? '', uso: p?.uso ?? '', fios: [...(p?.fios ?? [])] as Fio[], curto: p?.curto ?? '', fundo: p?.fundo ?? 'azul', foto: p?.foto ?? null, solo: p?.solo ?? null, deitado: p?.deitado ?? false, imagem: p?.imagem ?? '' },
    conferir: (v) => ({
      ...faltando(v, { nome: 'Escreva o nome do produto.', medida: 'Escreva a medida, como 100 g.', frase: 'Diga em uma frase para que serve.', uso: 'Explique como usar.' }),
      ...(lerPreco(v.preco) === undefined && { preco: 'Escreva o preço em reais, como 45 ou 49,90.' }), ...(!v.fios.length && { fios: 'Marque ao menos um tipo.' }),
    }),
    salvar: async (v) => {
      const dados = { ...v, preco: lerPreco(v.preco), curto: v.curto.trim() || primeira(v.nome), imagem: v.imagem.trim() || v.nome.trim() }, { resposta: { id } } = await gravar(() => (p ? mudarItem('produtos', p.id, dados) : criarItem('produtos', dados)));
      marcarSalvo(`produtos:${id}`); if (!p) aoCriar(id);
    },
  }), { v, muda, erros } = f, curto = v.curto.trim() || primeira(v.nome) || 'Nome', cor = FUNDOS.find(([id]) => id === v.fundo)?.[2];
  return (
    <form ref={f.form} onSubmit={f.enviar} noValidate>
      <div className="grid grid-cols-[minmax(0,1fr)] items-end gap-5 sm:grid-cols-[auto_minmax(0,1fr)]">
        <div aria-hidden="true" className="flex gap-3">
          <figure className="w-38 min-w-0"><div className="h-48 overflow-clip rounded-2xl bg-gelo2"><FotoProduto produto={{ foto: v.foto, solo: v.solo, curto }} /></div><figcaption className="mt-1.5 text-peq text-cinza">No computador</figcaption></figure>
          <figure className="w-38 min-w-0">
            <div className={`@container flex h-48 flex-col items-center justify-end overflow-clip rounded-2xl pb-5 ${cor}`}>
              <span className={`font-titulo leading-[0.74] font-bold tracking-[-0.045em] whitespace-nowrap uppercase ${LETRA[v.fundo]}`} style={{ fontSize: `min(3.5rem, ${Math.round(130 / curto.length)}cqw)` }}>{curto}</span>
              {v.solo ? <img src={enderecoFoto(v.solo)} alt="" className="-mt-1 h-30 max-w-[84%] object-contain" /> : v.foto ? <img src={enderecoFoto(v.foto)} alt="" className="-mt-1 h-28 w-22 rounded-xl object-cover" /> : <span className="h-10" />}
            </div>
            <figcaption className="mt-1.5 text-peq text-cinza">No celular</figcaption>
          </figure>
        </div>
        <BotaoFoto tem={!!v.foto} aoTrocar={({ foto, recorte, deitado }) => muda({ foto, solo: recorte ? foto : null, deitado: recorte && deitado, imagem: '' })} aoTirar={() => muda({ foto: null, solo: null, deitado: false, imagem: '' })} />
      </div>
      <Grupo>
        <Texto rotulo="Nome" valor={v.nome} aoMudar={(nome) => muda({ nome })} max={40} erro={erros.nome} className="sm:col-span-2" />
        <Texto rotulo="Preço" antes="R$" modo="decimal" valor={v.preco} aoMudar={(preco) => muda({ preco })} max={10} erro={erros.preco} />
        <Texto rotulo="Medida" valor={v.medida} aoMudar={(medida) => muda({ medida })} max={20} erro={erros.medida} ajuda="Como está no rótulo: 100 g, 250 ml." />
        <Texto rotulo="Para que serve" valor={v.frase} aoMudar={(frase) => muda({ frase })} max={90} erro={erros.frase} className="sm:col-span-2" />
        <Texto rotulo="Como usar" linhas={2} valor={v.uso} aoMudar={(uso) => muda({ uso })} max={200} erro={erros.uso} className="sm:col-span-2" />
        {v.foto && <Texto rotulo="Descrição da foto" valor={v.imagem} aoMudar={(imagem) => muda({ imagem })} max={160} ajuda="Lida em voz alta para quem não enxerga a tela." className="sm:col-span-2" />}
      </Grupo>
      <Grupo titulo="Para quem">
        <div role="group" aria-label="Tipos de fio" className="flex flex-wrap gap-2 sm:col-span-2">
          {fios.map((x) => { const tem = v.fios.includes(x.id); return <button key={x.id} type="button" aria-pressed={tem} aria-invalid={!!erros.fios} onClick={() => muda({ fios: fios.filter((y) => (y.id === x.id ? !tem : v.fios.includes(y.id))).map((y) => y.id) })} className={`min-h-12 rounded-full px-5 font-semibold ${tem ? 'bg-tinta text-white' : 'bg-white hover:bg-azul3'}`}>{x.nome}</button>; })}
          {erros.fios && <p className="w-full text-peq font-semibold text-erro">{erros.fios}</p>}
        </div>
      </Grupo>
      <Grupo titulo="No celular">
        <Texto rotulo="Palavra grande atrás do produto" valor={v.curto} aoMudar={(x) => muda({ curto: x })} max={10} ajuda={`Até 10 letras.${v.curto.trim() ? '' : ` Sem nada, fica "${curto}".`}`} />
        <div><p className="mb-1.5 font-semibold">Cor da tela</p>
          <Opcoes rotulo="Cor da tela" valor={v.fundo} aoEscolher={(fundo) => muda({ fundo })} itens={FUNDOS.map(([id]) => ({ id }))} className="grid grid-cols-3 gap-2" classeItem="escolha flex h-14 items-center justify-center gap-2 px-2 text-peq font-medium" desenha={(id) => { const x = FUNDOS.find(([y]) => y === id); return <><span className={`size-5 rounded-full ring-2 ring-white ${x?.[2]}`} />{x?.[1]}</>; }} />
        </div>
      </Grupo>
      <div className="h-6" />
      <Barra f={f} criar={p ? undefined : 'Criar produto'} />
    </form>
  );
}
