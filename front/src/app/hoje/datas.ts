import { dataLocal } from './agenda';

export interface Entendido {
  /** O texto sem a data e a hora */
  titulo: string;
  dia: string | null;
  hora: string | null;
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

const semAcento = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

// O \b do JavaScript não conhece letras com acento.
const regra = (...partes: string[]) => new RegExp(`(?<![\\p{L}\\p{N}/:])${partes.join('')}(?![\\p{L}\\p{N}/:])`, 'iu');

const ANTES = '(?<antes>(?:até|para|pra|pro|em|no|na|nesta|neste|nessa|nesse|de|do|da)\\s+(?:[oa]\\s+)?)?';
/** "todo dia 7" se repete, e "rua 7 de setembro" é endereço: não são uma data. */
const NAO_DEPOIS_DE = '(?<!(?:tod[oa]s?(?:\\s+[oa]s)?|rua|r\\.|avenida|av\\.?|praça)\\s+)';
/** "dia 7 a 10" é um período: melhor não adivinhar. */
const SEM_PERIODO = '(?!\\s+(?:a|ao|e|até)\\s+(?:o\\s+)?(?:dia\\s+)?\\d{1,2}(?![\\d:]|\\s*h))';

const RELATIVA = regra(ANTES, '(?<relativa>depois\\s+de\\s+amanh[ãa]|amanh[ãa]|hoje)');
const POR_EXTENSO = regra(
  NAO_DEPOIS_DE, ANTES, NAO_DEPOIS_DE, '(?:dia\\s+)?(?<d>\\d{1,2})[ºo°]?\\s+(?:de\\s+)?',
  '(?<mes>janeiro|fevereiro|mar[çc]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|(?<=de\\s+)(?:jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez))',
  '(?:\\s+(?:de\\s+)?(?<a>\\d{4}))?', SEM_PERIODO,
);
const COM_BARRA = regra(ANTES, '(?<comDia>dia\\s+)?(?<d>\\d{1,2})/(?<m>\\d{1,2})(?:/(?<a>\\d{4}|\\d{2}))?', SEM_PERIODO);
const SO_O_DIA = regra(NAO_DEPOIS_DE, ANTES, NAO_DEPOIS_DE, 'dia\\s+(?<d>\\d{1,2})[ºo°]?', SEM_PERIODO);
/** "segunda via" e "na quinta série" não são dias da semana. */
const DA_SEMANA = regra(
  NAO_DEPOIS_DE, ANTES, NAO_DEPOIS_DE, '(?<proxima>pr[óo]xim[oa]\\s+)?',
  '(?<semana>domingo|segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado)(?<feira>[\\s-]feira)?(?<vem>\\s+que\\s+vem)?',
  '(?!\\s+(?:via|parte|dose|vez|fase|etapa|edição|aula|série|prova|temporada|opção|chamada|semana|mão)(?!\\p{L}))',
);
const DEPOIS_DA_SEMANA = /^\s*(?:$|[,.\-–(]|\d|(?:às?|as|ao|de|à|cedo|depois|antes|com|no|na)(?!\p{L}))/iu;

const RELOGIO = '\\d{1,2}(?:\\s*h(?:oras?)?\\s*(?:[0-5]\\d)?|:[0-5]\\d(?:\\s*h)?)';
const FAIXA = regra(`(?:das?|de)\\s+(?<h>\\d{1,2})(?:(?:\\s*h(?:oras?)?|:)\\s*(?<min>[0-5]\\d)?)?\\s+(?:às|as|a|até)\\s+(?:as\\s+|às\\s+)?${RELOGIO}`);
const HORA = regra(
  '(?<antes>(?:(?:por\\s+volta|a\\s+partir)\\s+das|pelas|das|às|as|à|ao)\\s+)?',
  '(?:(?<meio>meio[\\s-]dia)(?<emeia>\\s+e\\s+meia)?|(?<h>\\d{1,2})(?:\\s*(?<letra>h(?:oras?)?)\\s*(?<minH>[0-5]\\d)?|:(?<min>[0-5]\\d)(?:\\s*h)?)?)',
  '(?:\\s+da\\s+(?<parte>manh[ãa]|tarde|noite|madrugada))?',
);

/** Lê a data e a hora escritas em português. Na dúvida, não adivinha: deixa no título. */
export function entenderData(texto: string, agora = new Date()): Entendido {
  const hoje = dataLocal(agora);
  let resto = texto.trim();
  const tirar = (m: RegExpExecArray) => (resto = resto.slice(0, m.index) + ' ' + resto.slice(m.index + m[0].length));

  const achado = acharDia(resto, agora);
  let dia = achado?.dia ?? null;
  // "até sexta" continua no título, porque diz mais do que a data.
  if (achado && !/^até/i.test(achado.trecho[0])) tirar(achado.trecho);

  let hora: string | null = null;
  const faixa = FAIXA.exec(resto);
  if (faixa) {
    // "das 14h às 16h": começa às 14h, e o título guarda até quando vai.
    hora = montarHora(+faixa.groups!['h'], +(faixa.groups!['min'] ?? 0));
  } else {
    for (const m of resto.matchAll(new RegExp(HORA.source, 'giu'))) {
      hora = lerHora(m, !!dia, resto.slice(0, m.index));
      if (!hora) continue;
      tirar(m);
      break;
    }
  }
  if (hora) dia ??= hoje;

  const titulo = resto.replace(/\s+/g, ' ').replace(/\s+([,.!?])/g, '$1').replace(/^[\s,.:–-]+|[\s,:–-]+$/g, '');
  return { titulo: titulo || texto.trim(), dia, hora };
}

function acharDia(texto: string, agora: Date): { dia: string; trecho: RegExpExecArray } | null {
  const [ano, mes, numero] = [agora.getFullYear(), agora.getMonth(), agora.getDate()];
  const hoje = dataLocal(agora);
  const daqui = (dias: number) => dataLocal(new Date(ano, mes, numero + dias));

  let m = RELATIVA.exec(texto);
  if (m) {
    const r = semAcento(m.groups!['relativa']);
    return { dia: daqui(r === 'hoje' ? 0 : r === 'amanha' ? 1 : 2), trecho: m };
  }

  m = POR_EXTENSO.exec(texto);
  let g = m?.groups;
  let doMes = g ? MESES.findIndex((n) => semAcento(n).startsWith(semAcento(g!['mes']))) : -1;
  if (!m) {
    m = COM_BARRA.exec(texto);
    g = m?.groups;
    // "1/2 xícara" e "3/4 do livro" são frações.
    if (g && !g['antes'] && !g['comDia'] && !g['a'] && /^(?:1\/[2-4]|2\/3|3\/4)$/.test(`${g['d']}/${g['m']}`)) return null;
    if (g) doMes = +g['m'] - 1;
  }
  if (m && g) {
    const escrito = g['a'] ? +g['a'] + (g['a'].length === 2 ? 2000 : 0) : null;
    let dia = montarDia(escrito ?? ano, doMes, +g['d']);
    // Sem ano, uma data que já passou é a do ano que vem.
    if (!escrito && (!dia || dia < hoje)) dia = montarDia(ano + 1, doMes, +g['d']);
    return dia && dia >= hoje ? { dia, trecho: m } : null;
  }

  m = SO_O_DIA.exec(texto);
  if (m) {
    for (let i = 0; i < 3; i++) {
      const primeiro = new Date(ano, mes + i, 1);
      const dia = montarDia(primeiro.getFullYear(), primeiro.getMonth(), +m.groups!['d']);
      if (dia && dia >= hoje) return { dia, trecho: m };
    }
    return null;
  }

  m = DA_SEMANA.exec(texto);
  if (m) {
    g = m.groups!;
    const qual = SEMANA.findIndex((n) => semAcento(n) === semAcento(g!['semana']));
    const claro = g['antes'] || g['proxima'] || g['feira'] || g['vem'] || qual === 0 || qual === 6 || m.index === 0;
    if (!claro && !DEPOIS_DA_SEMANA.test(texto.slice(m.index + m[0].length))) return null;
    // Na própria quinta, "quinta" é a da semana que vem: para o mesmo dia existe "hoje".
    return { dia: daqui((qual - agora.getDay() + 7) % 7 || 7), trecho: m };
  }
  return null;
}

function lerHora(m: RegExpMatchArray, temDia: boolean, vemAntes: string): string | null {
  const g = m.groups!;
  if (g['meio']) return g['emeia'] ? '12:30' : '12:00';
  const antes = g['antes']?.trim().toLowerCase();
  const h = +g['h'];
  const comMinutos = !!g['min'];
  const comLetra = !!g['letra'];
  if (!comMinutos && !comLetra && !g['parte']) {
    // "às 15" é hora; "lavar as 3 camisas" não é.
    if (antes !== 'às') return null;
  } else if (!antes && !g['parte'] && !comMinutos) {
    // "quinta 15h" é hora; "estudar 2h" e "por 8h" são duração.
    if (!temDia || h < 6 || /(?:por|durante|de|umas)\s*$/i.test(vemAntes)) return null;
  }
  const tarde = g['parte'] && /tarde|noite/i.test(g['parte']) && h < 12;
  return montarHora(tarde ? h + 12 : h, +(g['min'] ?? g['minH'] ?? 0));
}

const montarHora = (h: number, min: number) => (h < 24 ? `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}` : null);

function montarDia(ano: number, mes: number, dia: number): string | null {
  const d = new Date(ano, mes, dia);
  return d.getMonth() === mes && d.getDate() === dia ? dataLocal(d) : null;
}

/** Separa o texto em coisas. Uma data sozinha entre vírgulas ("dentista, dia 7, às 15h") fica com a coisa ao lado. */
export function separarItens(texto: string, agora = new Date()): string[] {
  return texto.split(/\n|;/).flatMap((linha) => {
    const itens: string[] = [];
    let solta = '';
    for (const parte of linha.split(/,(?!\d)/).map((p) => p.trim()).filter(Boolean)) {
      const e = entenderData(parte, agora);
      const soData = !!e.dia && e.titulo === parte;
      const anterior = itens.length ? entenderData(itens[itens.length - 1], agora) : null;
      if (soData && anterior && !(e.hora ? anterior.hora : anterior.dia)) itens[itens.length - 1] += ' ' + parte;
      else if (soData && !anterior) solta = (solta + ' ' + parte).trim();
      else {
        itens.push((solta + ' ' + parte).trim());
        solta = '';
      }
    }
    return solta ? [...itens, solta] : itens;
  });
}
