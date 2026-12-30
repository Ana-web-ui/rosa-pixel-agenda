import { TestBed } from '@angular/core/testing';
import { Calendario } from './calendario';

describe('Calendario', () => {
  function abrir(escolhido = '2030-01-10') {
    const f = TestBed.createComponent(Calendario);
    f.componentRef.setInput('hoje', '2030-01-10');
    f.componentRef.setInput('escolhido', escolhido);
    f.componentRef.setInput('marcas', { '2030-01-10': 1, '2030-01-15': 5 });
    f.detectChanges();
    const tela = f.nativeElement as HTMLElement;
    const botao = (nome: string) => tela.querySelector<HTMLButtonElement>(`button[aria-label="${nome}"]`)!;
    const titulo = () => tela.querySelector('h2')!.textContent!.trim();
    return { f, botao, titulo };
  }

  it('marca hoje, o dia escolhido e no máximo três pontinhos', () => {
    const { botao } = abrir('2030-01-15');
    expect(botao('10 de janeiro, 1 item').classList).toContain('hoje');
    const escolhido = botao('15 de janeiro, 5 itens');
    expect(escolhido.getAttribute('aria-pressed')).toBe('true');
    expect(escolhido.querySelectorAll('i').length).toBe(3);
  });

  it('anda pelos meses e vira o ano', () => {
    const { f, botao, titulo } = abrir();
    expect(titulo()).toBe('Janeiro 2030');
    botao('Mês anterior').click();
    f.detectChanges();
    expect(titulo()).toBe('Dezembro 2029');
    botao('Próximo mês').click();
    botao('Próximo mês').click();
    f.detectChanges();
    expect(titulo()).toBe('Fevereiro 2030');
  });

  it('avisa o dia tocado e acompanha o mês dele', () => {
    const { f, botao, titulo } = abrir();
    const tocados: string[] = [];
    f.componentInstance.escolher.subscribe((d) => tocados.push(d));
    botao('1 de fevereiro').click();
    expect(tocados).toEqual(['2030-02-01']);
    f.componentRef.setInput('escolhido', tocados[0]);
    f.detectChanges();
    expect(titulo()).toBe('Fevereiro 2030');
  });
});
