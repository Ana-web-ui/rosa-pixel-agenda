import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Config, PerfilResposta, Respostas, Sessao, Tarefa, TarefaDados } from './modelos';

/** Todas as conversas com o back ficam aqui. */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  config = () => firstValueFrom(this.http.get<Config>('/api/config'));

  cadastrar = (nome: string, email: string, senha: string) =>
    firstValueFrom(this.http.post<Sessao>('/api/auth/cadastro', { nome, email, senha }));
  entrar = (email: string, senha: string) => firstValueFrom(this.http.post<Sessao>('/api/auth/login', { email, senha }));
  entrarComGoogle = (credencial: string) => firstValueFrom(this.http.post<Sessao>('/api/auth/google', { credencial }));
  apagarConta = () => firstValueFrom(this.http.delete<void>('/api/conta'));

  perfil = () => firstValueFrom(this.http.get<PerfilResposta>('/api/perfil'));
  salvarPerfil = (respostas: Respostas) => firstValueFrom(this.http.put<PerfilResposta>('/api/perfil', { respostas }));

  tarefas = async () => (await firstValueFrom(this.http.get<Tarefa[]>('/api/tarefas'))).map(arrumar);
  criar = async (tarefas: TarefaDados[]) =>
    (await firstValueFrom(this.http.post<Tarefa[]>('/api/tarefas', { tarefas }))).map(arrumar);
  atualizar = async (id: string, dados: TarefaDados) =>
    arrumar(await firstValueFrom(this.http.put<Tarefa>('/api/tarefas/' + id, dados)));
  apagar = async (id: string) => {
    try {
      await firstValueFrom(this.http.delete<void>('/api/tarefas/' + id));
    } catch (e) {
      // 404: já não existia, que é o que a gente queria.
      if (!(e instanceof HttpErrorResponse && e.status === 404)) throw e;
    }
  };

  organizar = (texto: string, agora: string) =>
    firstValueFrom(this.http.post<TarefaDados[]>('/api/ia/organizar', { texto, agora }));
  quebrar = (titulo: string) => firstValueFrom(this.http.post<string[]>('/api/ia/quebrar', { titulo }));
}

/** O Java devolve a hora como 15:00:00; a tela usa 15:00. */
const arrumar = (t: Tarefa): Tarefa => ({ ...t, hora: t.hora?.slice(0, 5) ?? null });

export function mensagemDeErro(e: unknown): string {
  if (e instanceof HttpErrorResponse) {
    if (typeof e.error?.mensagem === 'string') return e.error.mensagem;
    if (e.status === 0 || e.status >= 502) return 'Não consegui falar com o servidor. Tente de novo daqui a pouco.';
  }
  return 'Algo não funcionou desta vez. Tente de novo.';
}
