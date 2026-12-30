/** O botão oficial "Entrar com Google" (Google Identity Services). */
interface GoogleId {
  initialize(o: { client_id: string; callback: (r: { credential: string }) => void }): void;
  renderButton(onde: HTMLElement, o: Record<string, unknown>): void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

let script: Promise<void> | undefined;
const carregar = () =>
  (script ??= new Promise<void>((ok, falhou) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => ok();
    s.onerror = () => {
      script = undefined;
      falhou(new Error('Google indisponível'));
    };
    document.head.append(s);
  }));

export async function botaoDoGoogle(clientId: string, onde: HTMLElement, aoEntrar: (credencial: string) => void) {
  await carregar();
  const id = window.google!.accounts.id;
  id.initialize({ client_id: clientId, callback: (r) => aoEntrar(r.credential) });
  id.renderButton(onde, { theme: 'outline', size: 'large', text: 'continue_with', locale: 'pt-BR', width: 280 });
}
