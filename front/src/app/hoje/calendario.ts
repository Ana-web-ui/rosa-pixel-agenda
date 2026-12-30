import { Component, computed, effect, input, output, signal, untracked } from '@angular/core';
import { diasDoMes } from './agenda';

/** O mês inteiro, com pontinhos nos dias que têm alguma coisa. */
@Component({
  selector: 'app-calendario',
  template: `
    <div class="mes">
      <h2 aria-live="polite">{{ titulo().mes }} <small>{{ titulo().ano }}</small></h2>
      <button type="button" aria-label="Mês anterior" (click)="mudarMes(-1)"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" /></svg></button>
      <button type="button" aria-label="Próximo mês" (click)="mudarMes(1)"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" /></svg></button>
    </div>
    <div class="dias">
      @for (s of semana; track s) {
        <b aria-hidden="true">{{ s }}</b>
      }
      @for (d of dias(); track d.data) {
        <button
          type="button"
          [class.fora]="d.fora"
          [class.hoje]="d.data === hoje()"
          [class.escolhido]="d.data === escolhido()"
          [attr.aria-pressed]="d.data === escolhido()"
          [attr.aria-label]="d.nome + (quantos(d.data) ? ', ' + quantos(d.data) + (quantos(d.data) === 1 ? ' item' : ' itens') : '')"
          (click)="escolher.emit(d.data)"
        >
          {{ d.numero }}
          <span>
            @for (p of pontos.slice(0, quantos(d.data)); track p) {
              <i></i>
            }
          </span>
        </button>
      }
    </div>
  `,
  styleUrl: './calendario.css',
})
export class Calendario {
  /** Datas em AAAA-MM-DD */
  readonly hoje = input.required<string>();
  readonly escolhido = input.required<string>();
  /** Quantas coisas há em cada dia */
  readonly marcas = input.required<Record<string, number>>();
  readonly escolher = output<string>();

  protected readonly semana = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  protected readonly pontos = [1, 2, 3];
  /** Primeiro dia do mês à vista */
  private readonly mes = signal(new Date());

  constructor() {
    // Quando a pessoa escolhe um dia de outro mês, o calendário vai junto.
    effect(() => {
      const [ano, mes] = this.escolhido().split('-').map(Number);
      untracked(() => this.mes.set(new Date(ano, mes - 1, 1)));
    });
  }

  protected readonly dias = computed(() => diasDoMes(this.mes().getFullYear(), this.mes().getMonth()));
  protected readonly titulo = computed(() => {
    const nome = this.mes().toLocaleDateString('pt-BR', { month: 'long' });
    return { mes: nome[0].toUpperCase() + nome.slice(1), ano: this.mes().getFullYear() };
  });

  protected quantos = (data: string) => this.marcas()[data] ?? 0;
  protected mudarMes = (n: number) => this.mes.update((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));
}
