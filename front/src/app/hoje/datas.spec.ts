import { entenderData, separarItens } from './datas';

// Quarta-feira, 30 de dezembro de 2026
const agora = new Date(2026, 11, 30, 14, 30);

describe('entenderData', () => {
  it.each([
    ['eu tenho dentista marcado no dia 7 de janeiro', 'eu tenho dentista marcado', '2027-01-07', null],
    ['dentista dia 7 de janeiro às 15h', 'dentista', '2027-01-07', '15:00'],
    ['Dentista 7 de jan às 15h30', 'Dentista', '2027-01-07', '15:30'],
    ['consulta 1º de março de 2028', 'consulta', '2028-03-01', null],
    ['dentista 7/1 15:00', 'dentista', '2027-01-07', '15:00'],
    ['dentista 07/01/2027 as 9h', 'dentista', '2027-01-07', '09:00'],
    ['pagar a conta dia 5', 'pagar a conta', '2027-01-05', null],
    ['pagar a conta dia 31', 'pagar a conta', '2026-12-31', null],
    ['dentista quinta às 15h', 'dentista', '2026-12-31', '15:00'],
    ['reunião na segunda-feira 10h', 'reunião', '2027-01-04', '10:00'],
    ['academia quarta', 'academia', '2027-01-06', null],
    ['almoço no sábado ao meio-dia', 'almoço', '2027-01-02', '12:00'],
    ['Amanhã ligar para a avó às 8 da noite', 'ligar para a avó', '2026-12-31', '20:00'],
    ['mercado depois de amanhã', 'mercado', '2027-01-01', null],
    ['remédio às 22h', 'remédio', '2026-12-30', '22:00'],
    ['entregar o trabalho até sexta', 'entregar o trabalho até sexta', '2027-01-01', null],
    ['aula amanhã das 14h às 16h', 'aula das 14h às 16h', '2026-12-31', '14:00'],
    ['amanhã', 'amanhã', '2026-12-31', null],
  ])('%s', (texto, titulo, dia, hora) => {
    expect(entenderData(texto, agora)).toEqual({ titulo, dia, hora });
  });

  it.each([
    'comprar ração', 'pegar a segunda via do RG', 'ler 3/4 do livro', 'comprar 1/2 kg de queijo', 'estudar 2h',
    'lavar as 3 camisas', 'farmácia 24h', 'regar as plantas todo dia 5', 'academia toda quinta', 'ir na rua 7 de setembro',
    'viagem dia 7 a 10', 'prova 31/02', 'comprar 2 cadernos', 'boleto de 10/12/2025', 'terminar a quarta parte do relatório',
  ])('não inventa data em "%s"', (texto) => {
    expect(entenderData(texto, agora)).toEqual({ titulo: texto, dia: null, hora: null });
  });
});

describe('separarItens', () => {
  it('junta a data que ficou sozinha entre vírgulas', () => {
    expect(separarItens('dentista, dia 7 de janeiro, às 15h, comprar ração', agora)).toEqual(['dentista dia 7 de janeiro às 15h', 'comprar ração']);
    expect(separarItens('amanhã, dentista\nlavar a roupa; pão', agora)).toEqual(['amanhã dentista', 'lavar a roupa', 'pão']);
  });
});
