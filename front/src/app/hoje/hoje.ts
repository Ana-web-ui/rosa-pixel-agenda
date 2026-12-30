import { Component, DestroyRef, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, mensagemDeErro } from '../core/api';
import { Respostas, Tarefa, TarefaDados, paraDados } from '../core/modelos';
import { Flor } from '../shared/flor';
import { dataLocal, montarDia } from './agenda';

const RASCUNHO = 'rosa-pixel-rascunho';
const ENERGIA = 'rosa-pixel-energia';

@Component({
  selector: 'app-hoje',
  imports: [FormsModule, NgTemplateOutlet, RouterLink, Flor],
  templateUrl: './hoje.html',
  styleUrl: './hoje.css',
})
export class Hoje {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly janela = viewChild.required<ElementRef<HTMLDialogElement>>('janela');

  protected readonly tarefas = signal<Tarefa[]>([]);
  protected readonly respostas = signal<Respostas>({});
  protected readonly comIa = signal(false);
  protected readonly carregado = signal(false);
  protected readonly erroGeral = signal('');

  protected readonly energias = ['Baixa', 'Média', 'Boa'];
  protected readonly energia = signal(energiaDeHoje());
  protected readonly verTudo = signal(false);
  private readonly puladas = signal<string[]>([]);
  private readonly relogio = signal(new Date());

  protected readonly dia = computed(() => montarDia(this.tarefas(), this.energia(), this.respostas(), this.relogio()));
  protected readonly dataDeHoje = computed(() => dataLocal(this.relogio()));
  protected readonly lista = computed(() => (this.verTudo() ? this.dia().hoje : this.dia().mostradas));
  protected readonly agora = computed(() => {
    const fila = this.dia().fila;
    return fila.find((t) => !this.puladas().includes(t.id)) ?? fila[0] ?? null;
  });

  protected readonly texto = signal(localStorage.getItem(RASCUNHO) ?? '');
  protected readonly recado = signal('');
  protected readonly ocupado = signal(false);
  protected readonly aviso = signal('');
  protected readonly podeDesfazer = signal(false);
  private desfazerUltima: (() => Promise<void>) | null = null;
  private tempoDoAviso?: ReturnType<typeof setTimeout>;

  protected readonly editando = signal<Tarefa | null>(null);
  protected form = { titulo: '', primeiroPasso: '', dia: '', hora: '' };

  constructor() {
    this.carregar();
    const relogio = setInterval(() => this.relogio.set(new Date()), 60_000);
    inject(DestroyRef).onDestroy(() => clearInterval(relogio));
  }

  protected async carregar() {
    this.erroGeral.set('');
    try {
      const [perfil, tarefas, config] = await Promise.all([this.api.perfil(), this.api.tarefas(), this.api.config()]);
      if (!perfil.respondido) {
        await this.router.navigateByUrl('/perfil');
        return;
      }
      this.respostas.set(perfil.respostas);
      this.tarefas.set(tarefas);
      this.comIa.set(config.ia);
      this.carregado.set(true);
    } catch (e) {
      this.erroGeral.set(mensagemDeErro(e));
    }
  }

  protected mudarEnergia(valor: number) {
    localStorage.setItem(ENERGIA, dataLocal() + valor);
    this.energia.set(valor);
    this.verTudo.set(false);
    this.puladas.set([]);
  }

  // ---- escrever e organizar ----

  protected rascunhar(texto: string) {
    this.texto.set(texto);
    localStorage.setItem(RASCUNHO, texto);
    this.recado.set('');
  }

  protected async organizar() {
    const texto = this.texto().trim();
    if (!texto || this.ocupado()) return;
    this.ocupado.set(true);
    this.recado.set('Separando com calma...');
    try {
      const d = new Date();
      await this.guardar(await this.api.organizar(texto, dataLocal(d) + 'T' + d.toTimeString().slice(0, 8)));
    } catch (e) {
      this.recado.set(mensagemDeErro(e));
    }
    this.ocupado.set(false);
  }

  protected async guardarSemIa() {
    if (this.ocupado()) return;
    const titulos = this.texto().split(/\n|;|,(?!\d)/).map((t) => t.trim().slice(0, 160)).filter(Boolean).slice(0, 40);
    if (!titulos.length) return;
    this.ocupado.set(true);
    try {
      await this.guardar(titulos.map((titulo) => ({ titulo, primeiroPasso: '', dia: null, hora: null, peso: 2, feita: false, passos: [] })));
    } catch (e) {
      this.recado.set(mensagemDeErro(e));
    }
    this.ocupado.set(false);
  }

  private async guardar(novas: TarefaDados[]) {
    if (!novas.length) {
      this.recado.set('Não achei nenhuma tarefa aí. Quer escrever de outro jeito?');
      return;
    }
    const criadas = await this.api.criar(novas);
    this.tarefas.update((t) => [...t, ...criadas]);
    this.rascunhar('');
    this.avisar(criadas.length === 1 ? 'Guardei. Pode tirar da cabeça.' : `Guardei ${criadas.length} coisas. Pode tirar da cabeça.`, async () => {
      await Promise.all(criadas.map((c) => this.api.apagar(c.id)));
      const ids = criadas.map((c) => c.id);
      this.tarefas.update((t) => t.filter((x) => !ids.includes(x.id)));
    });
  }

  // ---- mexer nas tarefas ----

  private async mudar(t: Tarefa, mudanca: Partial<TarefaDados>, aviso?: string) {
    try {
      const nova = await this.api.atualizar(t.id, { ...paraDados(t), ...mudanca });
      this.trocar(nova);
      if (aviso) this.avisar(aviso, async () => this.trocar(await this.api.atualizar(t.id, paraDados(t))));
    } catch (e) {
      this.avisar(mensagemDeErro(e));
    }
  }

  private trocar(nova: Tarefa) {
    this.tarefas.update((todas) => todas.map((x) => (x.id === nova.id ? nova : x)));
  }

  protected concluir = (t: Tarefa) => this.mudar(t, { feita: true }, 'Floresceu.');
  protected reabrir = (t: Tarefa) => this.mudar(t, { feita: false }, 'Voltou para a lista.');
  protected hojeNao = (t: Tarefa) => this.mudar(t, { dia: null, hora: null }, 'Sem problema. Foi para “Quando der”.');
  protected pular = (t: Tarefa) => {
    const restam = this.dia().fila.filter((x) => x.id !== t.id && !this.puladas().includes(x.id));
    this.puladas.set(restam.length ? [...this.puladas(), t.id] : []);
  };
  protected marcarPasso = (t: Tarefa, i: number) =>
    this.mudar(t, { passos: t.passos.map((p, n) => (n === i ? { ...p, feito: !p.feito } : p)) });

  protected async quebrar(t: Tarefa) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    try {
      const passos = await this.api.quebrar(t.titulo);
      if (passos.length) await this.mudar(t, { passos: passos.map((texto) => ({ texto, feito: false })) }, 'Prontinho, em passos menores.');
      else this.avisar('Não consegui quebrar esta.');
    } catch (e) {
      this.avisar(mensagemDeErro(e));
    }
    this.ocupado.set(false);
  }

  // ---- ajustar ----

  protected abrir(t: Tarefa) {
    this.editando.set(t);
    this.form = { titulo: t.titulo, primeiroPasso: t.primeiroPasso, dia: t.dia ?? '', hora: t.hora ?? '' };
    this.janela().nativeElement.showModal();
  }

  protected fechar = () => this.janela().nativeElement.close();

  protected async salvar() {
    const t = this.editando();
    const f = this.form;
    if (!t || !f.titulo.trim()) return;
    this.fechar();
    await this.mudar(
      t,
      { titulo: f.titulo.trim(), primeiroPasso: f.primeiroPasso.trim(), dia: f.dia || (f.hora ? dataLocal() : null), hora: f.hora || null },
      'Salvo.',
    );
  }

  protected async apagar() {
    const t = this.editando();
    if (!t) return;
    this.fechar();
    try {
      await this.api.apagar(t.id);
      this.tarefas.update((todas) => todas.filter((x) => x.id !== t.id));
      this.avisar('Apagado.', async () => {
        const [deVolta] = await this.api.criar([paraDados(t)]);
        this.tarefas.update((todas) => [...todas, deVolta]);
      });
    } catch (e) {
      this.avisar(mensagemDeErro(e));
    }
  }

  // ---- avisos ----

  private avisar(texto: string, desfazer: (() => Promise<void>) | null = null) {
    this.aviso.set(texto);
    this.desfazerUltima = desfazer;
    this.podeDesfazer.set(!!desfazer);
    clearTimeout(this.tempoDoAviso);
    this.tempoDoAviso = setTimeout(() => this.aviso.set(''), 8000);
  }

  protected async desfazer() {
    const acao = this.desfazerUltima;
    this.desfazerUltima = null;
    this.aviso.set('');
    try {
      await acao?.();
    } catch (e) {
      this.avisar(mensagemDeErro(e));
    }
  }

  // ---- textos ----

  protected detalhe(t: Tarefa): string {
    return t.passos.find((p) => !p.feito)?.texto ?? t.primeiroPasso;
  }

  protected data(dia: string): string {
    return new Date(dia.length === 10 ? dia + 'T12:00' : dia).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' });
  }
}

function energiaDeHoje(): number {
  const salvo = localStorage.getItem(ENERGIA) ?? '';
  return salvo.startsWith(dataLocal()) ? +salvo.slice(10) || 2 : 2;
}
