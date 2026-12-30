import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { Sessao } from './modelos';

const CHAVE = 'rosa-pixel-sessao';
export const RASCUNHO = 'rascunho';
export const ENERGIA = 'energia';

/** Guarda quem está dentro do app. */
@Injectable({ providedIn: 'root' })
export class SessaoAtual {
  readonly dados = signal<Sessao | null>(ler());

  abrir(s: Sessao) {
    localStorage.setItem(CHAVE, JSON.stringify(s));
    this.dados.set(s);
  }

  /** Nome no localStorage só desta pessoa: quem entrar depois no mesmo aparelho não vê o que é dela. */
  chave = (nome: string) => `rosa-pixel-${nome}-${dono(this.dados()?.token)}`;

  /** O login venceu: o rascunho fica guardado para quando a mesma pessoa voltar. */
  expirar() {
    localStorage.removeItem(CHAVE);
    this.dados.set(null);
  }

  /** A pessoa pediu para sair: não deixa nada dela no aparelho. */
  sair() {
    for (const nome of [RASCUNHO, ENERGIA]) localStorage.removeItem(this.chave(nome));
    this.expirar();
  }
}

function ler(): Sessao | null {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) ?? 'null');
  } catch {
    return null;
  }
}

/** O id da pessoa, que vem dentro do token. */
function dono(token = ''): string {
  try {
    return JSON.parse(atob(token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/'))).sub ?? '';
  } catch {
    return '';
  }
}

export const precisaEntrar: CanActivateFn = () => !!inject(SessaoAtual).dados() || inject(Router).parseUrl('/entrar');

/** Coloca o token nos pedidos ao back e volta para a entrada quando ele vence. */
export const comToken: HttpInterceptorFn = (pedido, seguir) => {
  const sessao = inject(SessaoAtual);
  const router = inject(Router);
  const token = sessao.dados()?.token;
  if (!token || !pedido.url.startsWith('/api/') || pedido.url.startsWith('/api/auth/')) return seguir(pedido);
  return seguir(pedido.clone({ setHeaders: { Authorization: 'Bearer ' + token } })).pipe(
    catchError((e: HttpErrorResponse) => {
      if (e.status === 401) {
        sessao.expirar();
        router.navigateByUrl('/entrar');
      }
      return throwError(() => e);
    }),
  );
};
