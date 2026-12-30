import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Api, mensagemDeErro } from '../core/api';
import { Respostas } from '../core/modelos';
import { SessaoAtual } from '../core/sessao';
import { PERGUNTAS, Pergunta } from './perguntas';

/** As perguntas iniciais, uma por vez. Depois, também serve para mudar as respostas. */
@Component({
  selector: 'app-perfil',
  imports: [FormsModule],
  templateUrl: './perfil.html',
  styleUrl: './perfil.css',
})
export class Perfil {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  protected readonly sessao = inject(SessaoAtual);

  protected readonly perguntas = PERGUNTAS;
  protected readonly posicao = signal(0);
  protected readonly atual = computed(() => PERGUNTAS[this.posicao()]);
  protected readonly ultima = computed(() => this.posicao() === PERGUNTAS.length - 1);
  protected readonly escolhas = signal<Respostas>({});
  protected readonly outros = signal<Record<string, string>>({});
  protected readonly jaRespondeu = signal(false);
  protected readonly carregando = signal(true);
  /** Só dá para salvar depois de carregar: salvar troca todas as respostas de uma vez. */
  protected readonly carregado = signal(false);
  protected readonly ocupado = signal(false);
  protected readonly erro = signal('');
  protected readonly confirmando = signal(false);

  constructor() {
    this.carregar();
  }

  protected async carregar() {
    this.carregando.set(true);
    this.erro.set('');
    try {
      const p = await this.api.perfil();
      this.jaRespondeu.set(p.respondido);
      const escolhas: Respostas = {};
      const outros: Record<string, string> = {};
      for (const q of PERGUNTAS) {
        const dadas = p.respostas[q.id] ?? [];
        escolhas[q.id] = dadas.filter((r) => q.opcoes.includes(r));
        outros[q.id] = dadas.filter((r) => !q.opcoes.includes(r)).join('; ');
      }
      this.escolhas.set(escolhas);
      this.outros.set(outros);
      this.carregado.set(true);
    } catch (e) {
      this.erro.set(mensagemDeErro(e));
    }
    this.carregando.set(false);
  }

  protected marcada = (q: Pergunta, opcao: string) => this.escolhas()[q.id]?.includes(opcao) ?? false;

  protected escolher(q: Pergunta, opcao: string) {
    this.escolhas.update((todas) => {
      const antes = todas[q.id] ?? [];
      const depois = q.unica ? [opcao] : antes.includes(opcao) ? antes.filter((o) => o !== opcao) : [...antes, opcao];
      return { ...todas, [q.id]: depois };
    });
  }

  protected escrever(q: Pergunta, texto: string) {
    this.outros.update((o) => ({ ...o, [q.id]: texto }));
  }

  protected seguir() {
    if (this.ultima()) this.salvar();
    else this.posicao.update((p) => p + 1);
  }

  protected async salvar() {
    if (!this.carregado()) return;
    const respostas: Respostas = {};
    for (const q of PERGUNTAS) {
      const outro = this.outros()[q.id]?.trim();
      const dadas = [...(this.escolhas()[q.id] ?? []), ...(outro ? [outro] : [])];
      if (dadas.length) respostas[q.id] = dadas;
    }
    this.ocupado.set(true);
    this.erro.set('');
    try {
      await this.api.salvarPerfil(respostas);
      await this.router.navigateByUrl('/');
    } catch (e) {
      this.erro.set(mensagemDeErro(e));
    }
    this.ocupado.set(false);
  }

  protected voltarAoDia = () => this.router.navigateByUrl('/');

  protected sair() {
    this.sessao.sair();
    this.router.navigateByUrl('/entrar');
  }

  protected async apagarConta() {
    this.ocupado.set(true);
    try {
      await this.api.apagarConta();
      this.sair();
    } catch (e) {
      this.erro.set(mensagemDeErro(e));
    }
    this.ocupado.set(false);
  }
}
