import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Api } from '../core/api';
import { Tarefa, TarefaDados } from '../core/modelos';
import { SessaoAtual } from '../core/sessao';
import { dataLocal } from './agenda';
import { Hoje } from './hoje';

const token = (id: string) => `x.${btoa(JSON.stringify({ sub: id }))}.x`;
const espera = () => new Promise((r) => setTimeout(r));
const falha = new HttpErrorResponse({ status: 502 });

/** Um back de mentira, que guarda as tarefas na memória. */
class ApiFalsa {
  banco = new Map<string, Tarefa>();
  proximo = 1;
  perfil = async () => ({ respondido: true, respostas: {} });
  config = async () => ({ googleClientId: '', ia: true });
  tarefas = async () => [...this.banco.values()];
  criar = async (novas: TarefaDados[]) => {
    if (novas.length > 40) throw new HttpErrorResponse({ status: 400 });
    return novas.map((d) => this.gravar('t' + this.proximo++, d));
  };
  atualizar = async (id: string, d: TarefaDados) => {
    await espera();
    return this.gravar(id, d);
  };
  apagar = async (id: string) => void this.banco.delete(id);
  organizar = async (_texto: string, _agora: string): Promise<TarefaDados[]> => [];
  quebrar = async (_titulo: string): Promise<string[]> => [];

  gravar(id: string, { feita, ...d }: TarefaDados): Tarefa {
    const t = { ...d, id, feitaEm: feita ? '2030-01-10T12:00:00Z' : null, criadaEm: id };
    this.banco.set(id, t);
    return t;
  }
}

const dados = (titulo: string, extra: Partial<TarefaDados> = {}): TarefaDados => ({
  titulo, primeiroPasso: '', dia: null, hora: null, peso: 2, feita: false, passos: [], ...extra,
});

describe('Hoje', () => {
  let api: ApiFalsa;

  beforeEach(() => {
    localStorage.clear();
    HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event('close')); };
    api = new ApiFalsa();
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: Api, useValue: api }] });
    TestBed.inject(SessaoAtual).abrir({ token: token('ana'), nome: 'Ana' });
  });

  async function abrirTela() {
    const f = TestBed.createComponent(Hoje);
    await espera();
    f.detectChanges();
    // Os membros são "protected" por causa do template.
    return f.componentInstance as any;
  }

  it('guarda listas com mais de 40 itens sem perder nada', async () => {
    const tela = await abrirTela();
    tela.rascunhar(Array.from({ length: 55 }, (_, i) => 'item ' + i).join('\n'));
    await tela.guardarSemIa();
    expect(api.banco.size).toBe(55);
    expect(tela.texto()).toBe('');
  });

  it('deixa na caixa o que é longo demais, em vez de cortar', async () => {
    const tela = await abrirTela();
    const longo = 'a'.repeat(161);
    tela.rascunhar('pão\n' + longo);
    await tela.guardarSemIa();
    expect([...api.banco.values()].map((t) => t.titulo)).toEqual(['pão']);
    expect(tela.texto()).toBe(longo);
    expect(tela.recado()).toContain('160');
  });

  it('se um lote falha, o que faltou continua na caixa', async () => {
    const tela = await abrirTela();
    const criar = api.criar;
    let vez = 0;
    api.criar = async (n) => { if (vez++) throw falha; return criar(n); };
    tela.rascunhar(Array.from({ length: 42 }, (_, i) => 'item ' + i).join('\n'));
    await tela.guardarSemIa();
    expect(api.banco.size).toBe(40);
    expect(tela.texto()).toBe('item 40\nitem 41');
  });

  it('não apaga o que foi escrito enquanto a IA organizava', async () => {
    const tela = await abrirTela();
    let responder!: (t: TarefaDados[]) => void;
    api.organizar = () => new Promise((r) => (responder = r));
    tela.rascunhar('dentista');
    const pedido = tela.organizar();
    tela.rascunhar('dentista, comprar ração');
    responder([dados('Ir ao dentista')]);
    await pedido;
    expect(tela.texto()).toBe('comprar ração');
  });

  it('desfazer devolve o texto original', async () => {
    const tela = await abrirTela();
    api.organizar = async () => [dados('Ir ao dentista')];
    tela.rascunhar('dentista quinta');
    await tela.organizar();
    await tela.desfazer();
    expect(api.banco.size).toBe(0);
    expect(tela.tarefas()).toEqual([]);
    expect(tela.texto()).toBe('dentista quinta');
  });

  it('desfazer com falha parcial tira da tela o que já foi apagado e deixa tentar de novo', async () => {
    const tela = await abrirTela();
    tela.rascunhar('a\nb\nc');
    await tela.guardarSemIa();
    const apagar = api.apagar;
    api.apagar = async (id) => { if (id === 't2') throw falha; return apagar(id); };
    await tela.desfazer();
    expect(tela.tarefas().map((t: Tarefa) => t.titulo)).toEqual(['b']);
    expect(tela.texto()).toBe('');
    api.apagar = apagar;
    await tela.desfazer();
    expect(tela.tarefas()).toEqual([]);
    expect(tela.texto()).toBe('a\nb\nc');
  });

  it('dois passos marcados depressa ficam os dois marcados', async () => {
    const t = api.gravar('x', dados('roupa', { passos: [{ texto: '1', feito: false }, { texto: '2', feito: false }] }));
    const tela = await abrirTela();
    await Promise.all([tela.marcarPasso(t, 0), tela.marcarPasso(t, 1)]);
    expect(api.banco.get('x')!.passos.map((p) => p.feito)).toEqual([true, true]);
  });

  it('concluir enquanto a IA quebra em passos não reabre a tarefa', async () => {
    const t = api.gravar('x', dados('roupa'));
    const tela = await abrirTela();
    let responder!: (p: string[]) => void;
    api.quebrar = () => new Promise((r) => (responder = r));
    const pedido = tela.quebrar(t);
    const feito = tela.concluir(t);
    responder(['Pegar o cesto']);
    await Promise.all([pedido, feito]);
    expect(api.banco.get('x')!.feitaEm).not.toBeNull();
    expect(tela.ocupado()).toBe(false);
  });

  it('desfazer volta só o que a ação mudou', async () => {
    const t = api.gravar('x', dados('roupa', { passos: [{ texto: '1', feito: false }] }));
    const tela = await abrirTela();
    await tela.concluir(t);
    await tela.marcarPasso(t, 0);
    await tela.desfazer();
    expect(api.banco.get('x')).toMatchObject({ feitaEm: null, passos: [{ feito: true }] });
  });

  it('se salvar falha, a janela continua aberta com o que foi escrito', async () => {
    const t = api.gravar('x', dados('roupa'));
    const tela = await abrirTela();
    const atualizar = api.atualizar;
    api.atualizar = async () => { throw falha; };
    tela.abrir(t);
    tela.form.titulo = 'Lavar a roupa';
    await tela.salvar();
    const janela = tela.janela().nativeElement as HTMLDialogElement;
    expect(janela.open).toBe(true);
    expect(tela.form.titulo).toBe('Lavar a roupa');
    expect(tela.erroAoSalvar()).not.toBe('');
    api.atualizar = atualizar;
    await tela.salvar();
    expect(janela.open).toBe(false);
    expect(api.banco.get('x')!.titulo).toBe('Lavar a roupa');
  });

  it('sem IA, guarda no dia e na hora que a pessoa escreveu', async () => {
    const tela = await abrirTela();
    const ano = new Date().getFullYear() + 1;
    tela.rascunhar(`dentista dia 7 de janeiro de ${ano}, às 15h, comprar ração`);
    await tela.guardarSemIa();
    expect([...api.banco.values()]).toMatchObject([
      { titulo: 'dentista', dia: `${ano}-01-07`, hora: '15:00' },
      { titulo: 'comprar ração', dia: null, hora: null },
    ]);
    expect(tela.marcas()).toEqual({ [`${ano}-01-07`]: 1 });
  });

  it('ao ajustar uma tarefa antiga, a data escrita no título já vem preenchida', async () => {
    const ano = new Date().getFullYear() + 1;
    const t = { ...api.gravar('x', dados(`dentista 7 de janeiro de ${ano} às 15h`)), criadaEm: new Date().toISOString() };
    const tela = await abrirTela();
    tela.abrir(t);
    expect(tela.form).toMatchObject({ titulo: 'dentista', dia: `${ano}-01-07`, hora: '15:00' });
  });

  describe('calendário', () => {
    const daqui = (dias: number) => {
      const d = new Date();
      return dataLocal(new Date(d.getFullYear(), d.getMonth(), d.getDate() + dias));
    };

    it('mostra as tarefas do dia escolhido e volta para hoje', async () => {
      api.gravar('a', dados('hoje', { dia: daqui(0) }));
      api.gravar('b', dados('depois', { dia: daqui(3) }));
      const tela = await abrirTela();
      const titulos = () => tela.cartoes().map((t: Tarefa) => t.titulo);
      expect(titulos()).toEqual(['hoje']);
      tela.escolherDia(daqui(3));
      expect(titulos()).toEqual(['depois']);
      tela.escolherDia(daqui(0));
      expect(titulos()).toEqual(['hoje']);
    });

    it('marca uma coisa nova no dia escolhido, e dá para desfazer', async () => {
      const tela = await abrirTela();
      tela.escolherDia(daqui(3));
      tela.novaNoDia();
      tela.form.titulo = 'Dentista';
      tela.form.hora = '15:00';
      await tela.salvar();
      expect(tela.janela().nativeElement.open).toBe(false);
      expect(tela.cartoes()).toMatchObject([{ titulo: 'Dentista', dia: daqui(3), hora: '15:00' }]);
      expect(tela.marcas()).toEqual({ [daqui(3)]: 1 });
      await tela.desfazer();
      expect(api.banco.size).toBe(0);
      expect(tela.marcas()).toEqual({});
    });

    it('se marcar falha, a janela continua aberta com o que foi escrito', async () => {
      const tela = await abrirTela();
      api.criar = async () => { throw falha; };
      tela.novaNoDia();
      tela.form.titulo = 'Dentista';
      await tela.salvar();
      expect(tela.janela().nativeElement.open).toBe(true);
      expect(tela.form.titulo).toBe('Dentista');
      expect(tela.erroAoSalvar()).not.toBe('');
    });

    it('se a janela foi fechada durante a espera, o erro aparece no aviso', async () => {
      const tela = await abrirTela();
      api.criar = async () => { await espera(); throw falha; };
      tela.novaNoDia();
      tela.form.titulo = 'Dentista';
      const pedido = tela.salvar();
      tela.fechar();
      await pedido;
      expect(tela.aviso()).not.toBe('');
    });
  });

  it('o rascunho é só de quem escreveu', async () => {
    const sessao = TestBed.inject(SessaoAtual);
    (await abrirTela()).rascunhar('segredo da Ana');
    sessao.expirar();
    sessao.abrir({ token: token('bia'), nome: 'Bia' });
    expect((await abrirTela()).texto()).toBe('');
    sessao.expirar();
    sessao.abrir({ token: token('ana'), nome: 'Ana' });
    expect((await abrirTela()).texto()).toBe('segredo da Ana');
    sessao.sair();
    expect(JSON.stringify({ ...localStorage })).not.toContain('segredo');
  });
});
