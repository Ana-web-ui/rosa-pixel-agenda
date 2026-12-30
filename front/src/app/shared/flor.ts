import { Component, computed, input } from '@angular/core';

const DESENHO = [
  '....P....', '..P.L.P..', '.PPLLLPP.', '.PPPLPPP.', '.PDPPPDP.', '.PPDPDPP.', '.PPPDPPP.', '..PPDPP..',
  '...PPP...', '....G....', '....G.GG.', '....GGG..', 'GG..G....', '.GGGG....', '....G....',
];
const TONS = [
  { P: '#ef7f9f', L: '#fcd0dc', D: '#c85c7d' },
  { P: '#ffffff', L: '#fff0f4', D: '#ee9cb3' },
  { P: '#f7a0b6', L: '#ffffff', D: '#d66d8a' },
];

/** Uma flor em pixel art. O peso da tarefa escolhe a cor. */
@Component({
  selector: 'app-flor',
  template: `
    <svg viewBox="0 0 9 15" shape-rendering="crispEdges" role="img" [attr.aria-label]="nome()">
      @for (p of pixels(); track $index) {
        <rect [attr.x]="p.x" [attr.y]="p.y" width="1.03" height="1.03" [attr.fill]="p.cor" />
      }
    </svg>
  `,
  styles: ':host { display: block; flex: none; width: 34px } svg { display: block }',
})
export class Flor {
  readonly nome = input.required<string>();
  readonly peso = input(1);
  protected readonly pixels = computed(() => {
    const cores: Record<string, string> = { ...TONS[this.peso() % 3], G: 'var(--folha)' };
    return DESENHO.flatMap((linha, y) => [...linha].map((c, x) => ({ x, y, cor: cores[c] })).filter((p) => p.cor));
  });
}
