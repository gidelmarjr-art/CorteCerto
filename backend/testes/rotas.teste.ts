/* As rotas de ponta a ponta, num PostgreSQL de verdade. Usa um banco separado, terminado em _teste. */
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import pg from 'pg';
import { criarApp } from '../src/app.ts';
import { criarBanco, type Banco } from '../src/banco.ts';
import { urlDoBanco } from '../src/config.ts';
import { porCatalogo } from '../src/tarefas/catalogo.ts';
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
const manda = (method: 'POST' | 'PATCH' | 'DELETE', u: string, payload?: object, comLogin = true) => app.inject({ method, url: u, payload, headers: comLogin ? { cookie } : {} });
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
  for (const [m, u, c] of [['PATCH', `/agendamentos/${id}`, { status: 'concluido' }], ['POST', '/servicos', {}], ['PATCH', '/barbeiros/rafa', { folga: 1 }], ['DELETE', '/produtos/shampoo', undefined]] as const) {
    const r = await manda(m, u, c, false); assert.equal(r.statusCode, 401, `${m} ${u}`);
  }
  assert.equal((await pega('/agendamentos/rafa?data=2099-03-04')).statusCode, 401);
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
  assert.equal((await manda('PATCH', '/servicos/sobrancelha', { preco: 30 })).json().preco, 30);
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
test('todas as tabelas ficam fechadas para a API pública do Supabase', async () => {
  const { rows } = await banco.query("select relname from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace and not relrowsecurity");
  assert.deepEqual(rows, []);
});
