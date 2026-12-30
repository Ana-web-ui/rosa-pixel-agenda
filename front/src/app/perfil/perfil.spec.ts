import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Api } from '../core/api';
import { Respostas } from '../core/modelos';
import { Perfil } from './perfil';

const espera = () => new Promise((r) => setTimeout(r));

describe('Perfil', () => {
  it('não deixa salvar por cima das respostas quando elas não carregaram', async () => {
    const salvos: Respostas[] = [];
    let noAr = false;
    const api = {
      perfil: async () => {
        if (!noAr) throw new HttpErrorResponse({ status: 502 });
        return { respondido: true, respostas: { melhor_horario: ['Manhã'] } };
      },
      salvarPerfil: async (r: Respostas) => void salvos.push(r),
    };
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: Api, useValue: api }] });
    const f = TestBed.createComponent(Perfil);
    await espera();
    f.detectChanges();
    const tela = f.componentInstance as any;
    const pagina = f.nativeElement as HTMLElement;

    expect(pagina.querySelector('fieldset')).toBeNull();
    expect(pagina.textContent).toContain('Tentar de novo');
    await tela.salvar();
    expect(salvos).toEqual([]);

    noAr = true;
    await tela.carregar();
    f.detectChanges();
    expect(pagina.querySelector('fieldset')).not.toBeNull();
    await tela.salvar();
    expect(salvos).toEqual([{ melhor_horario: ['Manhã'] }]);
  });
});
