import { Component, DestroyRef, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, mensagemDeErro } from '../core/api';
import { Respostas, Tarefa, TarefaDados, paraDados } from '../core/modelos';
import { ENERGIA, RASCUNHO, SessaoAtual } from '../core/sessao';
import { Flor } from '../shared/flor';
import { dataLocal, diaEHora, itensDoDia, marcasDoCalendario, montarDia } from './agenda';
import { Calendario } from './calendario';
import { entenderData, separarItens } from './datas';

/** Quantas tarefas o back aceita de uma vez. */
const POR_VEZ = 40;
const TITULO_MAXIMO = 160;
const MUITO_LONGO = `O que ficou aqui passa de ${TITULO_MAXIMO} letras. Tente encurtar ou separar em linhas.`;

@Component({
  selector: 'app-hoje',
  imports: [FormsModule, RouterLink, Flor, Calendario],
  templateUrl: './hoje.html',
  styleUrl: './hoje.css',
})
export class Hoje {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly sessao = inject(SessaoAtual);
  private readonly chaveRascunho = this.sessao.chave(RASCUNHO);
  private readonly chaveEnergia = this.sessao.chave(ENERGIA);
  private readonly janela = viewChild.required<ElementRef<HTMLDialogElement>>('janela');

  protected readonly tarefas = signal<Tarefa[]>([]);
  protected readonly respostas = signal<Respostas>({});
  protected readonly comIa = signal(false);
  protected readonly carregado = signal(false);
  protected readonly erroGeral = signal('');

  protected readonly energias = ['Baixa', 'Média', 'Boa'];
  protected readonly energia = signal(energiaDeHoje(this.chaveEnergia));
  protected readonly verTudo = signal(false);
  private readonly puladas = signal<string[]>([]);
  private readonly relogio = signal(new Date());

  protected readonly dia = computed(() => montarDia(this.tarefas(), this.energia(), this.respostas(), this.relogio()));
  protected readonly dataDeHoje = computed(() => dataLocal(this.relogio()));
  /** Vazio quer dizer hoje, para virar junto com o dia à meia-noite. */
  private readonly escolhido = signal('');
  protected readonly diaEscolhido = computed(() => this.escolhido() || this.dataDeHoje());
  protected readonly marcas = computed(() => marcasDoCalendario(this.tarefas(), this.dataDeHoje()));
  protected readonly cartoes = computed(() => {
    const hoje = this.dataDeHoje();
    if (this.diaEscolhido() !== hoje) return itensDoDia(this.tarefas(), this.diaEscolhido(), hoje);
    return this.verTudo() ? this.dia().hoje : this.dia().mostradas;
  });
  protected readonly agora = computed(() => {
    const fila = this.dia().fila;
    return fila.find((t) => !this.puladas().includes(t.id)) ?? fila[0] ?? null;
  });

  protected readonly texto = signal(localStorage.getItem(this.chaveRascunho) ?? '');
  protected readonly recado = signal('');
  protected readonly ocupado = signal(false);
  protected readonly aviso = signal('');
  protected readonly podeDesfazer = signal(false);
  private desfazerUltima: (() => Promise<void>) | null = null;
  private tempoDoAviso?: ReturnType<typeof setTimeout>;

  protected readonly editando = signal<Tarefa | null>(null);
  /** A janela está aberta para marcar uma coisa nova */
  protected readonly criando = signal(false);
  protected readonly salvando = signal(false);
  protected readonly erroAoSalvar = signal('');
  /** A última ação de cada tarefa, para uma esperar a outra. */
  private readonly filas = new Map<string, Promise<unknown>>();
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
    localStorage.setItem(this.chaveEnergia, dataLocal() + valor);
    this.energia.set(valor);
    this.verTudo.set(false);
    this.puladas.set([]);
  }

  // ---- escrever e organizar ----

  protected rascunhar(texto: string) {
    this.texto.set(texto);
    localStorage.setItem(this.chaveRascunho, texto);
    this.recado.set('');
  }

  protected async organizar() {
    const texto = this.texto();
    if (!texto.trim() || this.ocupado()) return;
    this.ocupado.set(true);
    this.recado.set('Separando com calma...');
    try {
      const d = new Date();
      await this.guardar(await this.api.organizar(texto.trim(), dataLocal(d) + 'T' + d.toTimeString().slice(0, 8)), texto);
    } catch (e) {
      this.recado.set(mensagemDeErro(e));
    }
    this.ocupado.set(false);
  }

  protected async guardarSemIa() {
    if (this.ocupado()) return;
    const texto = this.texto();
    const itens = separarItens(texto);
    const titulos = itens.filter((t) => t.length <= TITULO_MAXIMO);
    const longos = itens.filter((t) => t.length > TITULO_MAXIMO);
    if (!titulos.length) {
      if (longos.length) this.recado.set(MUITO_LONGO);
      return;
    }
    this.ocupado.set(true);
    try {
      await this.guardar(titulos.map((t) => ({ ...entenderData(t), primeiroPasso: '', peso: 2, feita: false, passos: [] })), texto, longos);
    } catch (e) {
      this.recado.set(mensagemDeErro(e));
    }
    this.ocupado.set(false);
  }

  /** Guarda as tarefas e tira da caixa só o que foi guardado. "enviado" é o texto de onde elas vieram. */
  private async guardar(novas: TarefaDados[], enviado: string, longos: string[] = []) {
    if (!novas.length) {
      this.recado.set('Não achei nenhuma tarefa aí. Quer escrever de outro jeito?');
      return;
    }
    const criadas: Tarefa[] = [];
    let recado = longos.length ? MUITO_LONGO : '';
    try {
      for (let i = 0; i < novas.length; i += POR_VEZ) criadas.push(...(await this.api.criar(novas.slice(i, i + POR_VEZ))));
    } catch (e) {
      if (!criadas.length) throw e;
      recado = 'Não consegui guardar tudo. O que faltou continua aqui.';
    }
    this.tarefas.update((t) => [...t, ...criadas]);

    // A pessoa pode ter continuado a escrever durante a espera.
    const antes = this.texto();
    const soAcrescentou = antes.startsWith(enviado);
    if (!soAcrescentou) recado ||= 'Você mexeu no texto enquanto eu guardava, então deixei ele aqui.';
    const faltaram = novas.slice(criadas.length).map((t) => [t.titulo, t.dia?.split('-').reverse().join('/'), t.hora].filter(Boolean).join(' '));
    const depois = soAcrescentou ? juntar(...faltaram, ...longos, antes.slice(enviado.length).replace(/^[\s,;]+/, '')) : antes;
    this.rascunhar(depois);
    this.recado.set(recado);

    const devolverTexto = () => {
      const atual = this.texto();
      this.rascunhar(juntar(antes, atual.startsWith(depois) ? atual.slice(depois.length).trim() : atual));
    };
    const [{ dia, hora }] = criadas;
    const quando = dia ? ` para ${this.data(dia)}${hora ? ', ' + hora : ''}` : '';
    this.avisar(criadas.length === 1 ? `Guardei${quando}. Pode tirar da cabeça.` : `Guardei ${criadas.length} coisas. Pode tirar da cabeça.`, () =>
      this.desfazerCriadas(criadas.map((c) => c.id), devolverTexto),
    );
  }

  private async desfazerCriadas(ids: string[], devolverTexto: () => void) {
    const resultados = await Promise.allSettled(ids.map((id) => this.naFila(id, () => this.api.apagar(id))));
    const faltam = ids.filter((_, i) => resultados[i].status === 'rejected');
    this.tarefas.update((t) => t.filter((x) => !ids.includes(x.id) || faltam.includes(x.id)));
    if (faltam.length) this.avisar('Não consegui desfazer tudo. Quer tentar de novo?', () => this.desfazerCriadas(faltam, devolverTexto));
    else devolverTexto();
  }

  // ---- mexer nas tarefas ----

  private naFila<T>(id: string, acao: () => Promise<T>): Promise<T> {
    const vez = (this.filas.get(id) ?? Promise.resolve()).catch(() => {}).then(acao);
    this.filas.set(id, vez);
    return vez;
  }

  private atual = (id: string) => this.tarefas().find((x) => x.id === id);

  /** Muda só os campos pedidos, em cima da versão mais nova da tarefa. O back recebe sempre a tarefa inteira. */
  private aplicar(id: string, mudanca: (t: Tarefa) => Partial<TarefaDados>, aviso?: string): Promise<void> {
    return this.naFila(id, async () => {
      const t = this.atual(id);
      if (!t) return;
      const antes = paraDados(t);
      const campos = mudanca(t);
      const nova = await this.api.atualizar(id, { ...antes, ...campos });
      this.tarefas.update((todas) => todas.map((x) => (x.id === id ? nova : x)));
      if (!aviso) return;
      const voltar = Object.fromEntries(Object.keys(campos).map((c) => [c, antes[c as keyof TarefaDados]]));
      this.avisar(aviso, () => this.aplicar(id, () => voltar));
    });
  }

  private async mudar(t: Tarefa, mudanca: Partial<TarefaDados>, aviso?: string) {
    try {
      await this.aplicar(t.id, () => mudanca, aviso);
    } catch (e) {
      this.avisar(mensagemDeErro(e));
    }
  }

  protected concluir = (t: Tarefa) => this.mudar(t, { feita: true }, 'Floresceu.');
  protected reabrir = (t: Tarefa) => this.mudar(t, { feita: false }, 'Voltou para a lista.');
  protected hojeNao = (t: Tarefa) => this.mudar(t, { dia: null, hora: null }, 'Sem problema. Foi para “Quando der”.');
  protected pular = (t: Tarefa) => {
    const restam = this.dia().fila.filter((x) => x.id !== t.id && !this.puladas().includes(x.id));
    this.puladas.set(restam.length ? [...this.puladas(), t.id] : []);
  };
  protected async marcarPasso(t: Tarefa, i: number) {
    try {
      await this.aplicar(t.id, (x) => ({ passos: x.passos.map((p, n) => (n === i ? { ...p, feito: !p.feito } : p)) }));
    } catch (e) {
      this.avisar(mensagemDeErro(e));
    }
  }

  protected async quebrar(t: Tarefa) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    try {
      const passos = await this.api.quebrar(t.titulo);
      const agora = this.atual(t.id);
      // Se a tarefa foi feita ou apagada durante a espera, não precisa mais de passos.
      if (agora && !agora.feitaEm) {
        if (passos.length) await this.mudar(t, { passos: passos.map((texto) => ({ texto, feito: false })) }, 'Prontinho, em passos menores.');
        else this.avisar('Não consegui quebrar esta.');
      }
    } catch (e) {
      this.avisar(mensagemDeErro(e));
    }
    this.ocupado.set(false);
  }

  // ---- ajustar ----

  protected escolherDia(data: string) {
    this.escolhido.set(data === this.dataDeHoje() ? '' : data);
  }

  protected novaNoDia() {
    this.criando.set(true);
    this.form = { titulo: '', primeiroPasso: '', dia: this.diaEscolhido(), hora: '' };
    this.erroAoSalvar.set('');
    this.janela().nativeElement.showModal();
  }

  protected abrir(t: Tarefa) {
    this.editando.set(t);
    this.form = { titulo: t.titulo, primeiroPasso: t.primeiroPasso, dia: t.dia ?? '', hora: t.hora ?? '' };
    // Se a data ficou escrita no título, já deixa preenchida. "Amanhã" conta de quando a pessoa escreveu.
    if (!t.dia) {
      const e = entenderData(t.titulo, new Date(t.criadaEm));
      if (e.dia && e.dia >= this.dataDeHoje()) this.form = { ...this.form, titulo: e.titulo, dia: e.dia, hora: e.hora ?? '' };
    }
    this.erroAoSalvar.set('');
    this.janela().nativeElement.showModal();
  }

  protected fechar = () => this.janela().nativeElement.close();

  protected async salvar() {
    const t = this.editando();
    const f = this.form;
    if (this.criando()) return this.criar();
    if (!t || !f.titulo.trim() || this.salvando()) return;
    const mudanca = { titulo: f.titulo.trim(), primeiroPasso: f.primeiroPasso.trim(), ...diaEHora(t, f) };
    this.salvando.set(true);
    this.erroAoSalvar.set('');
    try {
      await this.aplicar(t.id, () => mudanca, 'Salvo.');
      if (this.editando() === t) this.fechar();
    } catch (e) {
      // A janela continua aberta, com o que a pessoa escreveu.
      if (this.editando() === t) this.erroAoSalvar.set(mensagemDeErro(e));
      else this.avisar(mensagemDeErro(e));
    }
    this.salvando.set(false);
  }

  private async criar() {
    const f = this.form;
    if (!f.titulo.trim() || this.salvando()) return;
    const nova = { titulo: f.titulo.trim(), primeiroPasso: f.primeiroPasso.trim(), ...diaEHora({ hora: null }, f), peso: 2, feita: false, passos: [] };
    this.salvando.set(true);
    this.erroAoSalvar.set('');
    try {
      const criadas = await this.api.criar([nova]);
      this.tarefas.update((todas) => [...todas, ...criadas]);
      if (this.criando()) this.fechar();
      this.avisar('Marcado.', () => this.desfazerCriadas(criadas.map((c) => c.id), () => {}));
    } catch (e) {
      if (this.criando()) this.erroAoSalvar.set(mensagemDeErro(e));
      else this.avisar(mensagemDeErro(e));
    }
    this.salvando.set(false);
  }

  protected async apagar() {
    const t = this.editando();
    if (!t) return;
    this.fechar();
    try {
      const apagada = await this.naFila(t.id, async () => {
        const ultima = this.atual(t.id) ?? t;
        await this.api.apagar(t.id);
        this.tarefas.update((todas) => todas.filter((x) => x.id !== t.id));
        return ultima;
      });
      this.avisar('Apagado.', async () => {
        const [deVolta] = await this.api.criar([paraDados(apagada)]);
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

const juntar = (...partes: string[]) => partes.filter((p) => p.trim()).join('\n');

function energiaDeHoje(chave: string): number {
  const salvo = localStorage.getItem(chave) ?? '';
  return salvo.startsWith(dataLocal()) ? +salvo.slice(10) || 2 : 2;
}
