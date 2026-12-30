import { Respostas } from '../core/modelos';

export interface Pergunta {
  /** Nome que vai para o banco e para a IA. Não mude depois de publicar. */
  id: string;
  texto: string;
  ajuda?: string;
  opcoes: string[];
  /** Uma resposta só */
  unica?: boolean;
  /** Mostra um campo para a pessoa escrever com as palavras dela */
  outro?: string;
}

/** Para criar uma pergunta nova, basta acrescentar aqui: a tela, o banco e a IA já entendem. */
export const PERGUNTAS: Pergunta[] = [
  {
    id: 'melhor_horario',
    texto: 'Em que horário você rende melhor?',
    opcoes: ['Manhã', 'Tarde', 'Noite', 'Muda todo dia'],
  },
  {
    id: 'o_que_trava',
    texto: 'O que mais te trava?',
    ajuda: 'Pode marcar mais de uma.',
    opcoes: ['Começar', 'Lembrar', 'Ter coisa demais', 'Terminar', 'Calcular o tempo'],
    outro: 'Outra coisa que te trava',
  },
  {
    id: 'metodo_que_ajudou',
    texto: 'Que método já te ajudou?',
    opcoes: ['Passos pequenos', 'Pomodoro', 'Lista no papel', 'Alarmes', 'Fazer junto com alguém', 'Nenhum ainda'],
    outro: 'Outro jeito que funcionou',
  },
  {
    id: 'nao_gosta',
    texto: 'O que você não gosta que um app faça?',
    ajuda: 'A gente evita.',
    opcoes: ['Cobrar atraso', 'Listas longas', 'Frases motivacionais', 'Horários rígidos', 'Notificação demais'],
    outro: 'Mais alguma coisa que te incomoda',
  },
  {
    id: 'como_quer_lembrete',
    texto: 'Como você prefere ser lembrada?',
    ajuda: 'Os avisos no celular ainda não existem nesta versão. Sua escolha fica guardada para quando chegarem.',
    opcoes: ['Notificação', 'Um lembrete mais leve', 'Prefiro nada'],
    unica: true,
  },
  {
    id: 'quanto_cabe_no_dia',
    texto: 'Quanta coisa cabe no seu dia sem pesar?',
    opcoes: ['1 ou 2', '3 a 5', 'Mais de 5', 'Depende do dia'],
    unica: true,
  },
];

/** Quantas tarefas sem hora mostrar hoje, pela energia (1 a 3) e pelas respostas. */
export function limiteDoDia(energia: number, respostas: Respostas): number {
  const porDia: Record<string, number> = { '1 ou 2': 2, '3 a 5': 4, 'Mais de 5': 8 };
  const base = porDia[respostas['quanto_cabe_no_dia']?.[0] ?? ''];
  let limite = base ? [Math.ceil(base / 2), base, base + 2][energia - 1] : [1, 3, 99][energia - 1];
  if (respostas['nao_gosta']?.includes('Listas longas')) limite = Math.min(limite, 4);
  return limite;
}

/** Diz se agora é um dos horários em que a pessoa rende melhor. */
export function rendeAgora(hora: number, respostas: Respostas): boolean {
  const periodo = hora < 5 ? 'Noite' : hora < 12 ? 'Manhã' : hora < 18 ? 'Tarde' : 'Noite';
  return respostas['melhor_horario']?.includes(periodo) ?? false;
}
