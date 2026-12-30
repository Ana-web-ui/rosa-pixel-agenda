export interface Passo {
  texto: string;
  feito: boolean;
}

/** O que o front envia para criar ou mudar uma tarefa. */
export interface TarefaDados {
  titulo: string;
  primeiroPasso: string;
  /** AAAA-MM-DD, ou null para "quando der" */
  dia: string | null;
  /** HH:MM */
  hora: string | null;
  /** 1 leve, 2 médio, 3 pesado */
  peso: number;
  feita: boolean;
  passos: Passo[];
}

export interface Tarefa extends Omit<TarefaDados, 'feita'> {
  id: string;
  feitaEm: string | null;
  criadaEm: string;
}

export interface Sessao {
  token: string;
  nome: string;
}

export interface Config {
  googleClientId: string;
  ia: boolean;
}

/** Nome da pergunta -> respostas escolhidas */
export type Respostas = Record<string, string[]>;

export interface PerfilResposta {
  respondido: boolean;
  respostas: Respostas;
}

export const paraDados = (t: Tarefa): TarefaDados => ({
  titulo: t.titulo,
  primeiroPasso: t.primeiroPasso,
  dia: t.dia,
  hora: t.hora,
  peso: t.peso,
  feita: !!t.feitaEm,
  passos: t.passos,
});
