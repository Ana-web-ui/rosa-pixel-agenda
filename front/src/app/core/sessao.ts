import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { Sessao } from './modelos';

const CHAVE = 'rosa-pixel-sessao';

/** Guarda quem está dentro do app. */
@Injectable({ providedIn: 'root' })
export class SessaoAtual {
  readonly dados = signal<Sessao | null>(ler());

  abrir(s: Sessao) {
    localStorage.setItem(CHAVE, JSON.stringify(s));
    this.dados.set(s);
  }

  sair() {
    localStorage.removeItem(CHAVE);
    this.dados.set(null);
  }
}

function ler(): Sessao | null {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) ?? 'null');
  } catch {
    return null;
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
        sessao.sair();
        router.navigateByUrl('/entrar');
      }
      return throwError(() => e);
    }),
  );
};
