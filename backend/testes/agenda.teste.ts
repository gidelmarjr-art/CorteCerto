import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Agenda, horarios, turnos, type Faixa } from '../src/agenda.ts';
import { ehData } from '../src/tempo.ts';

const h = (hora: number, min = 0) => hora * 60 + min;
const rafa = { id: 'rafa', folga: 2, almoco: h(12) }, casa: Faixa = [h(9), h(20)];
const livres = (l: { hora: string; livre: boolean }[]) => l.filter((x) => x.livre).map((x) => x.hora);
// 2027-03-01 é segunda; 02, terça
const agenda = (min: number, ocupados: [string, Faixa[]][] = [], fechados: string[] = []) => new Agenda({ regras: { passo: 30, diasAbertos: 60, antecedencia: 20 }, agora: { data: '2027-03-01', min }, semana: new Map([[1, casa], [2, casa], [3, casa], [6, [h(8), h(18)]]]), fechados: new Set(fechados), ocupados: new Map(ocupados) });

test('o almoço divide o dia em dois turnos', () => assert.deepEqual(turnos(casa, rafa, '2027-03-01'), [[h(9), h(12)], [h(13), h(20)]]));
test('na folga e com a casa fechada não há turno', () => { assert.deepEqual(turnos(casa, rafa, '2027-03-02'), []); assert.deepEqual(turnos(undefined, rafa, '2027-03-01'), []); });
test('almoço fora do expediente não cria turno ao contrário', () => assert.deepEqual(turnos([h(8), h(12)], rafa, '2027-03-01'), [[h(8), h(12)]]));

test('o serviço precisa caber inteiro antes do almoço e do fechamento', () => {
  const l = livres(horarios([[h(9), h(12)], [h(13), h(20)]], [], 90, 30, 0));
  assert.equal(l.includes('10:30'), true); assert.equal(l.includes('11:00'), false);
  assert.equal(l.includes('18:30'), true); assert.equal(l.includes('19:00'), false);
});
test('um atendimento ocupa também os horários que ele atravessa', () => {
  const l = livres(horarios([[h(13), h(20)]], [[h(14), h(15)]], 45, 30, 0));
  assert.deepEqual(l.slice(0, 2), ['13:00', '15:00']); // 13h30 invadiria as 14h
});
test('quem termina na hora em que o outro começa não conflita', () => assert.equal(livres(horarios([[h(13), h(20)]], [[h(14), h(15)]], 60, 30, 0)).includes('13:00'), true));

test('hoje só vale daqui a 20 minutos', () => { const l = livres(agenda(h(14, 11)).de(rafa, '2027-03-01')); assert.equal(l[0], '15:00'); assert.equal(livres(agenda(h(14, 10)).de(rafa, '2027-03-01'))[0], '14:30'); });
test('ontem, feriado e além do prazo não têm horário', () => {
  const a = agenda(0, [], ['2027-03-03']);
  for (const d of ['2027-02-28', '2027-03-03', '2027-05-01']) assert.deepEqual(a.de(rafa, d), []);
  assert.equal(a.ultimoDia, '2027-04-30');
});
test('data que não existe é recusada', () => { assert.equal(ehData('2027-02-30'), false); assert.equal(ehData('2027-13-01'), false); assert.equal(ehData('2028-02-29'), true); });
