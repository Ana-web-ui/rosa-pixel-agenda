import { Respostas, Tarefa } from '../core/modelos';
import { limiteDoDia, rendeAgora } from '../perfil/perguntas';

export interface Dia {
  hoje: Tarefa[];
  mostradas: Tarefa[];
  guardadas: number;
  proximas: Tarefa[];
  quandoDer: Tarefa[];
  feitas: Tarefa[];
  /** Fila do cartão "Só isto, agora" */
  fila: Tarefa[];
}

/** Data local, no formato AAAA-MM-DD. */
export const dataLocal = (d = new Date()) =>
  [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');

/** Dia e hora depois de ajustar. Hora nova sem dia vale para hoje; quem tira o dia manda para "quando der". */
export function diaEHora(antes: { hora: string | null }, form: { dia: string; hora: string }, hoje = dataLocal()) {
  const horaNova = !!form.hora && form.hora !== antes.hora;
  const dia = form.dia || (horaNova ? hoje : null);
  return { dia, hora: dia ? form.hora || null : null };
}

const minutos = (hora: string) => +hora.slice(0, 2) * 60 + +hora.slice(3, 5);

/** Separa as tarefas do jeito que a tela mostra. Nada aqui vira "atrasado". */
export function montarDia(tarefas: Tarefa[], energia: number, respostas: Respostas, agora = new Date()): Dia {
  const data = dataLocal(agora);
  const abertas = tarefas.filter((t) => !t.feitaEm);
  // Com energia boa, ou no horário em que a pessoa rende melhor, as mais pesadas vêm primeiro.
  const pesadasAntes = energia === 3 || (energia === 2 && rendeAgora(agora.getHours(), respostas));

  const hoje = abertas
    .filter((t) => t.dia === data)
    .sort((a, b) =>
      (a.hora ?? '99').localeCompare(b.hora ?? '99') ||
      (pesadasAntes ? b.peso - a.peso : a.peso - b.peso) ||
      a.criadaEm.localeCompare(b.criadaEm),
    );
  const comHora = hoje.filter((t) => t.hora);
  const semHora = hoje.filter((t) => !t.hora);
  const vagas = Math.max(limiteDoDia(energia, respostas) - comHora.length, comHora.length ? 0 : 1);
  const mostradas = [...comHora, ...semHora.slice(0, vagas)];

  const quando = (t: Tarefa) => t.dia + (t.hora ?? '99');
  const proximas = abertas.filter((t) => t.dia && t.dia > data).sort((a, b) => quando(a).localeCompare(quando(b)));
  const quandoDer = abertas.filter((t) => !t.dia || t.dia < data).sort((a, b) => a.criadaEm.localeCompare(b.criadaEm));
  const feitas = tarefas.filter((t) => t.feitaEm).sort((a, b) => b.feitaEm!.localeCompare(a.feitaEm!));

  const minutoAtual = agora.getHours() * 60 + agora.getMinutes();
  const emCimaDaHora = comHora.filter((t) => Math.abs(minutos(t.hora!) - minutoAtual) <= 60);
  const fila = [...emCimaDaHora, ...semHora, ...comHora.filter((t) => !emCimaDaHora.includes(t)), ...quandoDer];

  return { hoje, mostradas, guardadas: hoje.length - mostradas.length, proximas, quandoDer, feitas, fila };
}
