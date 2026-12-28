/* As rotas de ponta a ponta, num PostgreSQL de verdade. Usa um banco separado, terminado em _teste. */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';
import pg from 'pg';
import { criarApp } from '../src/aplicacao.ts';
import { criarBanco, type Banco } from '../src/banco.ts';
import { urlDoBanco } from '../src/config.ts';
import { porCatalogo } from '../src/tarefas/catalogo.ts';
import { lerDados, Parou } from '../src/tarefas/dados.ts';
import { porDono } from '../src/tarefas/dono.ts';
import { migrar } from '../src/tarefas/migrar.ts';

const url = new URL(urlDoBanco()), nome = `${url.pathname.slice(1)}_teste`;
let banco: Banco, app: Awaited<ReturnType<typeof criarApp>>, cookie = '';
const DONO = { email: 'dono@teste.test', senha: 'senha-so-do-teste' };
// segunda, 2 de março de 2099, 10h
const agora = () => ({ data: '2099-03-02', min: 600 });

before(async () => {
  const raiz = new pg.Client({ connectionString: url.href });
  await raiz.connect();
  await raiz.query(`drop database if exists ${nome} with (force)`);
  await raiz.query(`create database ${nome}`);
  await raiz.end();
  url.pathname = `/${nome}`;
  banco = criarBanco(url.href);
  await migrar(banco); await porCatalogo(banco); await porDono(banco, DONO.email, DONO.senha);
  app = await criarApp({ banco, agora, limites: false, log: false });
  cookie = String((await app.inject({ method: 'POST', url: '/sessao', payload: DONO })).headers['set-cookie']).split(';')[0]!;
});
after(async () => { await app.close(); await banco.end(); });
beforeEach(() => banco.query('delete from agendamentos'));

const pega = (u: string, comLogin = false) => app.inject({ url: u, headers: comLogin ? { cookie } : {} });
const manda = (method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', u: string, payload?: object, comLogin = true) => app.inject({ method, url: u, payload, headers: comLogin ? { cookie } : {} });
const pedido = (x: object = {}) => ({ barbeiroId: 'rafa', servicoId: 'degrade', cliente: 'Cliente Teste', telefone: '(11) 99999-8888', inicio: '2099-03-04T14:00', ...x });
const reserva = (x: object = {}) => manda('POST', '/agendamentos', pedido(x), false);

test('listas públicas vêm no formato do site', async () => {
  const [s, b, p, f] = await Promise.all(['/servicos', '/barbeiros', '/produtos', '/funcionamento'].map((u) => pega(u)));
  assert.deepEqual(s!.json()[0], { id: 'degrade', nome: 'Degradê', frase: 'Máquina do zero ao topo, com a transição conferida no espelho.', duracao: 45, preco: 55, ferramenta: 'maquina' });
  assert.deepEqual(b!.json().map((x: { id: string }) => x.id), ['rafa', 'teo', 'duda', 'nando']);
  assert.equal(b!.json()[1].almoco, 780); assert.deepEqual(b!.json()[0].favorito, { produto: 'po-modelador', motivo: 'Levanta o topo texturizado sem pesar no degradê.' });
  assert.equal(p!.json().length, 8);
  assert.deepEqual([f!.json().horarios['0'], f!.json().horarios['6'], f!.json().passo], [null, [480, 1080], 30]);
});

test('reserva, some da agenda e o cliente cancela com o código', async () => {
  const r = await reserva({ observacao: '  Alergia a talco ', produtos: [{ id: 'po-modelador', quantidade: 2 }] }), a = r.json();
  assert.equal(r.statusCode, 201);
  assert.deepEqual([a.servico, a.duracao, a.preco, a.telefone, a.observacao, a.inicio, a.status], ['Degradê', 45, 55, '11999998888', 'Alergia a talco', '2099-03-04T14:00', 'confirmado']);
  assert.deepEqual(a.produtos, [{ id: 'po-modelador', nome: 'Pó modelador', quantidade: 2, preco: 42 }]);
  const livre = async (hora: string) => (await pega('/barbeiros/rafa/horarios?data=2099-03-04&servico=degrade')).json().find((h: { hora: string }) => h.hora === hora).livre;
  assert.deepEqual([await livre('13:30'), await livre('14:00'), await livre('14:30'), await livre('15:00')], [false, false, false, true]);

  assert.equal((await manda('POST', `/agendamentos/${a.id}/cancelar`, { codigo: 'errado' }, false)).statusCode, 404);
  assert.equal((await manda('POST', `/agendamentos/${a.id}/cancelar`, { codigo: a.codigo }, false)).statusCode, 204);
  assert.equal(await livre('14:00'), true);
  assert.equal((await reserva()).statusCode, 201);
  // quem cancelou não consegue voltar por cima de quem pegou a vaga
  assert.equal((await manda('PATCH', `/agendamentos/${a.id}`, { status: 'confirmado' })).statusCode, 409);
});

test('40 pessoas no mesmo horário: uma consegue', async () => {
  const codigos = (await Promise.all(Array.from({ length: 40 }, (_, i) => reserva({ cliente: `Pessoa ${i}` })))).map((r) => r.statusCode);
  assert.equal(codigos.filter((c) => c === 201).length, 1); assert.equal(codigos.filter((c) => c === 409).length, 39);
});
test('serviços de durações diferentes que se cruzam nunca ficam um por cima do outro', async () => {
  const servicos = ['completo', 'pezinho', 'tesoura', 'degrade'], horas = ['14:00', '14:30', '15:00', '15:30', '16:00'];
  const r = await Promise.all(Array.from({ length: 60 }, (_, i) => reserva({ servicoId: servicos[i % 4], inicio: `2099-03-04T${horas[i % 5]}` })));
  assert.equal(r.every((x) => x.statusCode === 201 || x.statusCode === 409), true);
  const { rows: [c] } = await banco.query("select count(*)::int as n from agendamentos a join agendamentos b on a.id < b.id and a.barbeiro_id = b.barbeiro_id and tstzrange(a.inicio, a.fim) && tstzrange(b.inicio, b.fim)");
  assert.equal(c.n, 0); assert.ok(r.filter((x) => x.statusCode === 201).length >= 2);
});
test('o banco recusa sozinho, mesmo sem passar pela rota', async () => {
  const grava = (de: string, ate: string) => banco.query("insert into agendamentos (barbeiro_id, servico_id, cliente, telefone, inicio, fim, preco, codigo_hash) values ('teo', 'tesoura', 'Direto', '11999998888', $1, $2, 65, '\\x00')", [de, ate]);
  await grava('2099-03-04T14:00-03', '2099-03-04T15:00-03');
  await assert.rejects(grava('2099-03-04T14:59-03', '2099-03-04T15:30-03'), { code: '23P01' });
  await grava('2099-03-04T15:00-03', '2099-03-04T15:30-03');
});

test('pedido fora das regras é recusado', async () => {
  const casos: [object, number][] = [
    [{ inicio: '2099-03-08T14:00' }, 422], // domingo
    [{ inicio: '2099-03-03T14:00' }, 422], // folga do Rafa
    [{ inicio: '2099-03-04T12:00' }, 422], // almoço
    [{ inicio: '2099-03-04T14:10' }, 422], // fora da grade
    [{ inicio: '2099-03-01T14:00' }, 422], [{ inicio: '2099-08-04T14:00' }, 422], [{ inicio: '2099-02-30T14:00' }, 422],
    [{ inicio: '2099-03-02T10:00' }, 409], // já começou
    [{ inicio: '2099-03-04T19:30', servicoId: 'completo' }, 409], // não cabe
    [{ servicoId: 'nao-existe' }, 422], [{ barbeiroId: 'nao-existe' }, 422], [{ cliente: ' ' }, 422], [{ telefone: '123' }, 422],
    [{ produtos: [{ id: 'nao-existe', quantidade: 1 }] }, 422], [{ produtos: [{ id: 'shampoo', quantidade: 0 }] }, 422],
    [{ preco: 1 }, 422], [{ status: 'concluido' }, 422],
  ];
  for (const [x, codigo] of casos) { const r = await reserva(x); assert.equal(r.statusCode, codigo, `${JSON.stringify(x)} -> ${r.body}`); assert.equal(typeof r.json().erro, 'string'); }
  assert.equal((await banco.query('select 1 from agendamentos')).rowCount, 0);
});

test('/vagas bate com /horarios e só traz quem pode atender', async () => {
  await reserva(); await reserva({ barbeiroId: 'nando', inicio: '2099-03-04T09:00', servicoId: 'completo' });
  const v = (await pega('/vagas?servico=degrade&barbeiro=rafa')).json();
  assert.equal(Object.keys(v).length, 61); assert.deepEqual(v['2099-03-03'], {});
  const h = (await pega('/barbeiros/rafa/horarios?data=2099-03-04&servico=degrade')).json().filter((x: { livre: boolean }) => x.livre).map((x: { hora: string }) => x.hora);
  assert.deepEqual(Object.keys(v['2099-03-04']), h);
  const todos = (await pega('/vagas')).json()['2099-03-04'];
  assert.notEqual(todos['09:00'], 'nando'); assert.equal(todos['12:00'] === 'teo' || todos['12:00'] === 'nando', true); // Rafa almoça; Duda folga
  assert.equal((await pega('/vagas?servico=nao-existe')).statusCode, 404);
});

test('o que é do dono pede login', async () => {
  const { id } = (await reserva()).json();
  for (const [m, u, c] of [['PATCH', `/agendamentos/${id}`, { status: 'concluido' }], ['POST', '/servicos', {}], ['PATCH', '/barbeiros/rafa', { folga: 1 }], ['DELETE', '/produtos/shampoo', undefined], ['PUT', '/servicos/ordem', { ids: ['degrade'] }], ['DELETE', '/dias-fechados/2099-12-25', undefined]] as const) {
    const r = await manda(m, u, c, false); assert.equal(r.statusCode, 401, `${m} ${u}`);
  }
  for (const u of ['/agendamentos/rafa?data=2099-03-04', '/agendamentos/fora-do-horario', '/cadastro']) assert.equal((await pega(u)).statusCode, 401, u);
  assert.equal((await pega('/barbeiros')).json()[0].folga, 2); assert.equal((await pega('/produtos')).json().length, 8);
  const l = (await pega('/agendamentos/rafa?data=2099-03-04', true)).json();
  assert.equal(l.length, 1); assert.equal('codigo' in l[0] || 'codigo_hash' in l[0], false);
});
test('entrar e sair', async () => {
  assert.equal((await manda('POST', '/sessao', { ...DONO, senha: 'errada-errada' }, false)).statusCode, 401);
  assert.equal((await manda('POST', '/sessao', { ...DONO, email: 'ninguem@teste.test' }, false)).statusCode, 401);
  const r = await manda('POST', '/sessao', { ...DONO, email: ' DONO@teste.test ' }, false), c = String(r.headers['set-cookie']);
  assert.match(c, /HttpOnly/); assert.match(c, /SameSite=Strict/);
  const h = { cookie: c.split(';')[0]! };
  assert.equal((await app.inject({ url: '/sessao', headers: h })).statusCode, 200);
  assert.equal((await app.inject({ method: 'DELETE', url: '/sessao', headers: h })).statusCode, 204);
  assert.equal((await app.inject({ url: '/sessao', headers: h })).statusCode, 401);
});

test('cadastro: cria, muda, tira e recusa o que não serve', async () => {
  const novo = { id: 'sobrancelha', nome: 'Sobrancelha', frase: 'Na navalha.', duracao: 15, preco: 25.5, ferramenta: 'navalha' };
  assert.equal((await manda('POST', '/servicos', novo)).statusCode, 201); assert.equal((await manda('POST', '/servicos', novo)).statusCode, 409);
  assert.equal((await pega('/servicos')).json().at(-1).id, 'sobrancelha');
  for (const preco of [19.99, 8.2, 30]) assert.equal((await manda('PATCH', '/servicos/sobrancelha', { preco })).json().preco, preco);
  assert.equal((await manda('PATCH', '/servicos/sobrancelha', { preco: 19.999 })).statusCode, 422);
  assert.equal((await manda('PATCH', '/servicos/sobrancelha', {})).statusCode, 422); assert.equal((await manda('PATCH', '/servicos/sobrancelha', { preco: -1 })).statusCode, 422);
  assert.equal((await manda('PATCH', '/servicos/sobrancelha', { 'nome = nome; --': 'x' })).statusCode, 422); assert.equal((await manda('PATCH', '/servicos/nenhum', { preco: 1 })).statusCode, 404);
  assert.equal((await manda('DELETE', '/servicos/sobrancelha')).statusCode, 204); assert.equal((await pega('/servicos')).json().some((s: { id: string }) => s.id === 'sobrancelha'), false);
  const m = (await manda('PATCH', '/barbeiros/rafa', { almoco: 750, corte: { nome: 'Degradê alto', detalhe: 'Novo.', imagem: 'Foto.', servico: 'degrade' } })).json();
  assert.deepEqual([m.almoco, m.corte.nome], [750, 'Degradê alto']);
  assert.equal((await manda('PATCH', '/barbeiros/rafa', { favorito: { produto: 'nao-existe', motivo: 'x' } })).statusCode, 422);
  await manda('PATCH', '/barbeiros/rafa', { almoco: 720 });
});
test('mudar o preço não muda quem já reservou', async () => {
  const { id } = (await reserva()).json();
  await manda('PATCH', '/servicos/degrade', { preco: 99, duracao: 60 });
  const a = (await pega('/agendamentos/rafa?data=2099-03-04', true)).json().find((x: { id: string }) => x.id === id);
  assert.deepEqual([a.preco, a.duracao], [55, 45]);
  await manda('PATCH', '/servicos/degrade', { preco: 55, duracao: 45 });
});
test('barbeiro com horário marcado não sai; sem horário, sai e volta', async () => {
  const { id } = (await reserva()).json();
  assert.equal((await manda('DELETE', '/barbeiros/rafa')).statusCode, 409); assert.equal((await manda('PATCH', '/barbeiros/rafa', { ativo: false })).statusCode, 409);
  await manda('PATCH', `/agendamentos/${id}`, { status: 'concluido' });
  assert.equal((await manda('DELETE', '/barbeiros/rafa')).statusCode, 204);
  assert.equal((await reserva({ inicio: '2099-03-04T16:00' })).statusCode, 422); assert.equal((await pega('/barbeiros/rafa/horarios?data=2099-03-04')).statusCode, 404);
  assert.equal((await manda('PATCH', '/barbeiros/rafa', { ativo: true })).statusCode, 200); assert.equal((await pega('/barbeiros')).json()[0].id, 'rafa');
});
test('o id sai do nome, sem acento e sem repetir', async () => {
  const novo = { nome: '  Barba & Bigode ', frase: 'Os dois.', duracao: 30, preco: 45, ferramenta: 'navalha' };
  const [a, b] = [(await manda('POST', '/servicos', novo)).json(), (await manda('POST', '/servicos', novo)).json()];
  assert.deepEqual([a.id, a.nome, b.id], ['barba-bigode', 'Barba & Bigode', 'barba-bigode-2']);
  assert.equal((await manda('POST', '/servicos', { ...novo, nome: '   ' })).statusCode, 422);
  for (const x of [a, b]) await manda('DELETE', `/servicos/${x.id}`);
  const dono = (await pega('/cadastro', true)).json();
  assert.equal(dono.servicos.find((s: { id: string }) => s.id === a.id).ativo, false); assert.equal(dono.produtos.length, 8); assert.equal(dono.barbeiros.length, 4);
  assert.deepEqual([dono.barbeiros[0].foto, dono.barbeiros[0].recorte, dono.produtos[0].solo], ['/img/rafa.webp', true, '/img/solo-pomada-matte.webp']);
  await banco.query('delete from servicos where id = any($1)', [[a.id, b.id]]);
});
test('a ordem do site é a que o dono mandou', async () => {
  const ids = async () => (await pega('/barbeiros')).json().map((b: { id: string }) => b.id);
  assert.equal((await manda('PUT', '/barbeiros/ordem', { ids: ['nando', 'rafa', 'teo', 'duda'] })).statusCode, 204); assert.deepEqual(await ids(), ['nando', 'rafa', 'teo', 'duda']);
  await manda('PUT', '/barbeiros/ordem', { ids: ['rafa', 'teo', 'duda', 'nando'] }); assert.deepEqual(await ids(), ['rafa', 'teo', 'duda', 'nando']);
});
test('não sai do site o que a página inicial usa, nem o último da lista', async () => {
  const s = await manda('DELETE', '/servicos/degrade'), p = await manda('PATCH', '/produtos/po-modelador', { ativo: false });
  assert.equal(s.statusCode, 409); assert.match(s.json().erro, /Rafa/); assert.equal(p.statusCode, 409); assert.match(p.json().erro, /favorito de Rafa/);
  assert.equal((await manda('DELETE', '/produtos/shampoo')).statusCode, 204);
  assert.equal((await manda('PATCH', '/barbeiros/rafa', { favorito: { produto: 'shampoo', motivo: 'Limpa bem.' } })).statusCode, 422);
  assert.equal((await pega('/barbeiros')).json()[0].favorito.produto, 'po-modelador');
  await manda('PATCH', '/produtos/shampoo', { ativo: true });
  for (const b of ['teo', 'duda', 'nando']) assert.equal((await manda('DELETE', `/barbeiros/${b}`)).statusCode, 204);
  const ultimo = await manda('DELETE', '/barbeiros/rafa'); assert.equal(ultimo.statusCode, 409); assert.match(ultimo.json().erro, /único barbeiro/);
  for (const b of ['teo', 'duda', 'nando']) await manda('PATCH', `/barbeiros/${b}`, { ativo: true });
});
test('sem folga fixa, atende todos os dias em que a casa abre', async () => {
  assert.equal((await manda('PATCH', '/barbeiros/rafa', { folga: null })).json().folga, null);
  assert.ok((await pega('/barbeiros/rafa/horarios?data=2099-03-03')).json().length > 0); assert.equal((await pega('/barbeiros/rafa/horarios?data=2099-03-08')).json().length, 0);
  await manda('PATCH', '/barbeiros/rafa', { folga: 2 });
});
const semana = { 0: null, 1: [540, 1200], 2: [540, 1200], 3: [540, 1200], 4: [540, 1200], 5: [540, 1200], 6: [480, 1080] }, regras = { passo: 30, diasAbertos: 60, antecedencia: 15 };
test('horário da casa: muda, recusa o que não fecha e avisa quem ficou de fora', async () => {
  const original = (await pega('/funcionamento')).json();
  assert.equal((await manda('PUT', '/funcionamento', { horarios: semana, ...regras }, false)).statusCode, 401);
  assert.equal((await manda('PUT', '/funcionamento', { horarios: { ...semana, 1: [900, 600] }, ...regras })).statusCode, 422);
  assert.equal((await manda('PUT', '/funcionamento', { horarios: Object.fromEntries(Object.keys(semana).map((d) => [d, null])), ...regras })).statusCode, 422);
  const { 6: _, ...faltando } = semana; assert.equal((await manda('PUT', '/funcionamento', { horarios: faltando, ...regras })).statusCode, 422);

  const a = (await reserva({ inicio: '2099-03-04T19:00' })).json(); await reserva({ inicio: '2099-03-04T14:00' });
  const fora = async () => (await pega('/agendamentos/fora-do-horario', true)).json().map((x: { id: string }) => x.id);
  assert.deepEqual(await fora(), []);
  assert.equal((await manda('PUT', '/funcionamento', { horarios: { ...semana, 0: [600, 900], 3: [540, 1080] }, ...regras, passo: 20 })).statusCode, 204);
  const f = (await pega('/funcionamento')).json(); assert.deepEqual([f.horarios['0'], f.horarios['3'], f.passo], [[600, 900], [540, 1080], 20]);
  assert.deepEqual(await fora(), [a.id]);
  assert.equal((await manda('PUT', '/funcionamento', { horarios: original.horarios, passo: original.passo, diasAbertos: original.diasAbertos, antecedencia: original.antecedencia })).statusCode, 204);
  assert.deepEqual((await pega('/funcionamento')).json(), original); assert.deepEqual(await fora(), []);
  // a folga e o almoço também tiram gente do horário
  await manda('PATCH', '/barbeiros/rafa', { folga: 3 }); assert.equal((await fora()).length, 2);
  await manda('PATCH', '/barbeiros/rafa', { folga: 2, almoco: 840 }); assert.equal((await fora()).length, 1);
  await manda('PATCH', '/barbeiros/rafa', { almoco: 720 });
});
test('antecedência maior que um dia também segura o dia seguinte', async () => {
  await banco.query('update regras set antecedencia = 1500'); // agora são 10h de segunda: abre às 11h de terça
  const livres = async (d: string) => (await pega(`/barbeiros/teo/horarios?data=${d}`)).json().filter((h: { livre: boolean }) => h.livre).map((h: { hora: string }) => h.hora);
  assert.deepEqual(await livres('2099-03-02'), []); assert.equal((await livres('2099-03-03'))[0], '11:00');
  assert.equal((await reserva({ barbeiroId: 'teo', inicio: '2099-03-03T10:00' })).statusCode, 409);
  await banco.query('update regras set antecedencia = $1', [regras.antecedencia]);
});
test('dias fechados: um dia, um período, e reabrir', async () => {
  const fechados = async () => (await pega('/funcionamento')).json().fechados, antes = await fechados();
  assert.equal((await manda('POST', '/dias-fechados', { data: '2099-03-04', motivo: 'Reforma' }, false)).statusCode, 401);
  for (const x of [{ data: '2099-03-01', motivo: 'Já foi' }, { data: '2099-02-30', motivo: 'Não existe' }, { data: '2099-03-04', ate: '2099-03-03', motivo: 'Ao contrário' }, { data: '2099-03-04', ate: '2099-12-03', motivo: 'Longo demais' }, { data: '2099-03-04', motivo: ' ' }]) assert.equal((await manda('POST', '/dias-fechados', x)).statusCode, 422, x.motivo);
  await reserva();
  assert.equal((await manda('POST', '/dias-fechados', { data: '2099-03-04', ate: '2099-03-06', motivo: 'Reforma' })).statusCode, 204);
  assert.deepEqual(await fechados(), [...antes, '2099-03-04', '2099-03-05', '2099-03-06']);
  assert.equal((await reserva({ inicio: '2099-03-05T14:00' })).statusCode, 422); assert.equal((await pega('/agendamentos/fora-do-horario', true)).json().length, 1);
  assert.deepEqual((await pega('/cadastro', true)).json().diasFechados.at(-1), { data: '2099-03-06', motivo: 'Reforma' });
  assert.equal((await manda('DELETE', '/dias-fechados/2099-03-04?ate=2099-03-06')).statusCode, 204); assert.equal((await manda('DELETE', '/dias-fechados/2099-03-04')).statusCode, 404);
  assert.deepEqual(await fechados(), antes);
});
test('fotos: guarda, mostra e recusa o que não é imagem', async () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const envia = (payload: Buffer, tipo = 'image/png', h: object = { cookie }) => app.inject({ method: 'POST', url: '/fotos', payload, headers: { 'content-type': tipo, ...h } });
  assert.equal((await envia(png, 'image/png', {})).statusCode, 401);
  const r = await envia(png), { foto } = r.json(); assert.equal(r.statusCode, 201); assert.equal((await envia(png)).json().foto, foto);
  // o tipo vem do conteúdo: uma página disfarçada de foto não entra
  assert.equal((await envia(Buffer.from('<html><script>alert(1)</script>'))).statusCode, 422); assert.equal((await envia(png, 'text/html')).statusCode, 415);
  assert.equal((await envia(Buffer.concat([png, Buffer.alloc(2_100_000)]))).statusCode, 413);
  const v = await pega(foto); assert.deepEqual([v.statusCode, v.headers['content-type'], v.headers['x-content-type-options']], [200, 'image/png', 'nosniff']); assert.match(String(v.headers['cache-control']), /immutable/); assert.deepEqual(v.rawPayload, png);
  assert.equal((await pega('/fotos/00000000000000000000000000000000')).statusCode, 404);
  assert.equal((await manda('PATCH', '/barbeiros/rafa', { foto: 'https://outro-site.test/x.png' })).statusCode, 422);
  assert.equal((await manda('PATCH', '/barbeiros/rafa', { foto, recorte: false })).json().foto, foto);
  // em uso fica; esquecida, sai na próxima vez que alguém enviar uma foto
  await banco.query("update fotos set enviada_em = now() - interval '8 days'"); const outra = Buffer.concat([png, Buffer.from('x')]); await envia(outra); assert.equal((await pega(foto)).statusCode, 200);
  await manda('PATCH', '/barbeiros/rafa', { foto: '/img/rafa.webp', recorte: true }); await envia(outra); assert.equal((await pega(foto)).statusCode, 404);
});
test('todas as tabelas ficam fechadas para a API pública do Supabase', async () => {
  const { rows } = await banco.query("select relname from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace and not relrowsecurity");
  assert.deepEqual(rows, []);
});

test('limites: cada visitante conta sozinho, e ninguém se passa por outro', async () => {
  process.env.CHAVE_DO_SITE = 'chave-so-do-teste';
  // duas cópias do servidor, como na hospedagem: a contagem é uma só
  const copias = await Promise.all([1, 2].map(() => criarApp({ banco, agora, log: false })));
  const tenta = async (vezes: number, cabecalhos: (i: number) => Record<string, string>) => {
    const r: number[] = [];
    for (let i = 0; i < vezes; i++) r.push((await copias[i % 2]!.inject({ method: 'POST', url: '/sessao', headers: cabecalhos(i), payload: { email: 'ninguem@teste.test', senha: 'nao-e-essa' } })).statusCode);
    return r;
  };
  const doSite = (visitante: string) => ({ 'x-cortecerto-chave': 'chave-so-do-teste', 'x-cortecerto-visitante': visitante });
  try {
    assert.deepEqual(await tenta(6, () => doSite('203.0.113.5')), [401, 401, 401, 401, 401, 429]);
    assert.deepEqual(await tenta(1, () => doSite('203.0.113.6')), [401]);
    // sem a chave, o endereço informado não vale: quem troca de endereço a cada pedido cai na mesma contagem
    assert.deepEqual(await tenta(6, (i) => ({ 'x-cortecerto-visitante': `198.51.100.${i}`, 'x-forwarded-for': `198.51.100.${i}` })), [401, 401, 401, 401, 401, 429]);
    assert.deepEqual(await tenta(6, (i) => doSite(`2001:db8:1:2::${i + 1}`)), [401, 401, 401, 401, 401, 429]);
    assert.deepEqual(await tenta(1, () => ({ 'x-cortecerto-chave': 'outra', 'x-cortecerto-visitante': '203.0.113.7' })), [403]);
    // passado o prazo, volta a valer
    await banco.query("update tentativas set ate = now() - interval '1 second'");
    assert.deepEqual(await tenta(1, () => doSite('203.0.113.5')), [401]);
  } finally { delete process.env.CHAVE_DO_SITE; await Promise.all(copias.map((c) => c.close())); }
});

test('tabelas criadas à mão no SQL Editor são reconhecidas, e a publicação segue', async () => {
  const mao = `${nome}_mao`, raiz = new pg.Client({ connectionString: urlDoBanco() }), daMao = new URL(url), pasta = new URL('../banco/', import.meta.url);
  daMao.pathname = `/${mao}`;
  await raiz.connect();
  await raiz.query(`drop database if exists ${mao} with (force)`); await raiz.query(`create database ${mao}`);
  const b = criarBanco(daMao.href), arquivos = readdirSync(pasta).filter((a) => a.endsWith('.sql')).sort();
  try {
    // só os dois primeiros à mão: o que falta entra sozinho
    for (const a of arquivos.slice(0, 2)) await b.query(readFileSync(new URL(a, pasta), 'utf8'));
    assert.deepEqual(await migrar(b), arquivos.slice(2));
    assert.deepEqual((await b.query('select arquivo from migracoes order by 1')).rows.map((r) => r.arquivo), arquivos);
    assert.deepEqual(await migrar(b), []);
    assert.equal(await porCatalogo(b), true);
  } finally { await b.end(); await raiz.query(`drop database ${mao} with (force)`); await raiz.end(); }
});

test('o .env.producao aceita a senha do banco como ela vem, e aponta tudo o que falta de uma vez', () => {
  const ler = (senha: string, dono = 'senha-do-#painel') => lerDados(`# nota\r\nDATABASE_URL=postgresql://postgres.abc:${senha}@aws-0-sa-east-1.pooler.supabase.com:6543/postgres\r\nDONO_EMAIL=dono@teste.test\r\nDONO_SENHA=${dono}\r\n`);
  const senhaDe = (escrita: string) => decodeURIComponent(new URL(ler(escrita).url).password);
  assert.equal(senhaDe('simples123'), 'simples123');
  assert.equal(senhaDe('[simples123]'), 'simples123');
  assert.equal(senhaDe('[a#b/c@d?e:1]'), 'a#b/c@d?e:1');
  assert.equal(senhaDe('ja%40pronta'), 'ja@pronta');
  assert.equal(ler('x').senha, 'senha-do-#painel');
  assert.throws(() => ler('[YOUR-PASSWORD]', 'curta'), (e: Error) => e instanceof Parou && /YOUR-PASSWORD/.test(e.message) && /10 caracteres/.test(e.message));
  assert.throws(() => lerDados('DATABASE_URL=\nDONO_EMAIL=\nDONO_SENHA=\n'), /DATABASE_URL, DONO_EMAIL e DONO_SENHA/);
  assert.throws(() => lerDados('DATABASE_URL=postgres://postgres:x@db.abc.supabase.co:5432/postgres\nDONO_EMAIL=a@b.c\nDONO_SENHA=1234567890'), /Direct connection/);
});

test('fora do computador, a conversa com o banco é cifrada e conferida', async () => {
  const ssl = (endereco: string, certificado?: string) => { const b = criarBanco(endereco, certificado), o = b.options; void b.end(); return [o.ssl, o.connectionString?.includes('sslmode')]; };
  assert.deepEqual(ssl('postgres://a:b@localhost:5432/c'), [false, false]);
  assert.deepEqual(ssl('postgres://a:b@banco.exemplo.com/c'), [true, false]);
  assert.deepEqual(ssl('postgres://a:b@banco.exemplo.com/c?sslmode=no-verify', 'QUJD'), [{ ca: ['-----BEGIN CERTIFICATE-----\nQUJD\n-----END CERTIFICATE-----'] }, false]);
  assert.deepEqual(ssl('postgres://a:b@banco/c?sslmode=disable'), [false, false]);
});
