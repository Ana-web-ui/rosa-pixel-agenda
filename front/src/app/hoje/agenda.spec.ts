import { Tarefa } from '../core/modelos';
import { diaEHora, montarDia } from './agenda';

const agora = new Date(2030, 0, 10, 14, 30);
const tarefa = (titulo: string, extra: Partial<Tarefa> = {}): Tarefa => ({
  id: titulo, titulo, primeiroPasso: '', dia: '2030-01-10', hora: null, peso: 2, passos: [], feitaEm: null, criadaEm: titulo, ...extra,
});

describe('diaEHora', () => {
  const hoje = '2030-01-10';

  it('manda para "quando der" quando a pessoa tira só o dia', () => {
    expect(diaEHora({ hora: '15:00' }, { dia: '', hora: '15:00' }, hoje)).toEqual({ dia: null, hora: null });
  });

  it('entende hora nova sem dia como hoje', () => {
    expect(diaEHora({ hora: null }, { dia: '', hora: '15:00' }, hoje)).toEqual({ dia: hoje, hora: '15:00' });
  });

  it('mantém o dia escolhido', () => {
    expect(diaEHora({ hora: '15:00' }, { dia: '2030-01-12', hora: '' }, hoje)).toEqual({ dia: '2030-01-12', hora: null });
  });
});

describe('montarDia', () => {
  const quatro = ['a', 'b', 'c', 'd'].map((t) => tarefa(t));

  it('mostra menos com energia baixa e guarda o resto', () => {
    const dia = montarDia(quatro, 1, {}, agora);
    expect(dia.mostradas.length).toBe(1);
    expect(dia.guardadas).toBe(3);
  });

  it('respeita quanto a pessoa disse que cabe no dia', () => {
    expect(montarDia(quatro, 2, { quanto_cabe_no_dia: ['1 ou 2'] }, agora).mostradas.length).toBe(2);
  });

  it('nunca esconde compromisso com hora', () => {
    const dia = montarDia([tarefa('x', { hora: '09:00' }), tarefa('y', { hora: '18:00' }), ...quatro], 1, {}, agora);
    expect(dia.mostradas.map((t) => t.titulo)).toEqual(['x', 'y']);
  });

  it('manda o que passou da data para "quando der"', () => {
    const dia = montarDia([tarefa('velha', { dia: '2030-01-08' })], 2, {}, agora);
    expect(dia.quandoDer.length).toBe(1);
    expect(dia.hoje.length).toBe(0);
  });

  it('traz as pesadas primeiro no horário em que a pessoa rende melhor', () => {
    const lista = [tarefa('leve', { peso: 1 }), tarefa('pesada', { peso: 3 })];
    expect(montarDia(lista, 2, { melhor_horario: ['Tarde'] }, agora).fila[0].titulo).toBe('pesada');
    expect(montarDia(lista, 2, { melhor_horario: ['Manhã'] }, agora).fila[0].titulo).toBe('leve');
  });

  it('coloca na frente o que está em cima da hora', () => {
    expect(montarDia([...quatro, tarefa('dentista', { hora: '15:00' })], 2, {}, agora).fila[0].titulo).toBe('dentista');
  });
});
