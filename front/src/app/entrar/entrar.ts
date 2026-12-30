import { Component, ElementRef, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Api, mensagemDeErro } from '../core/api';
import { Sessao } from '../core/modelos';
import { SessaoAtual } from '../core/sessao';
import { botaoDoGoogle } from './google';

@Component({
  selector: 'app-entrar',
  imports: [FormsModule],
  templateUrl: './entrar.html',
  styleUrl: './entrar.css',
})
export class Entrar {
  private readonly api = inject(Api);
  private readonly sessao = inject(SessaoAtual);
  private readonly router = inject(Router);
  private readonly lugarDoGoogle = viewChild.required<ElementRef<HTMLElement>>('google');

  protected readonly novaConta = signal(false);
  protected readonly comGoogle = signal(false);
  protected readonly ocupado = signal(false);
  protected readonly erro = signal('');
  protected readonly nome = signal('');
  protected readonly email = signal('');
  protected readonly senha = signal('');

  constructor() {
    afterNextRender(() => this.prepararGoogle());
  }

  private async prepararGoogle() {
    try {
      const { googleClientId } = await this.api.config();
      if (!googleClientId) return;
      await botaoDoGoogle(googleClientId, this.lugarDoGoogle().nativeElement, (credencial) =>
        this.abrir(() => this.api.entrarComGoogle(credencial)),
      );
      this.comGoogle.set(true);
    } catch {
      // Sem o Google, o e-mail e a senha continuam funcionando.
    }
  }

  protected enviar() {
    this.abrir(() =>
      this.novaConta()
        ? this.api.cadastrar(this.nome(), this.email(), this.senha())
        : this.api.entrar(this.email(), this.senha()),
    );
  }

  private async abrir(pedido: () => Promise<Sessao>) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.erro.set('');
    try {
      this.sessao.abrir(await pedido());
      // A tela do dia leva para as perguntas quando é a primeira vez.
      await this.router.navigateByUrl('/');
    } catch (e) {
      this.erro.set(mensagemDeErro(e));
    }
    this.ocupado.set(false);
  }
}
