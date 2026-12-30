package br.com.rosapixel.usuario;

import java.net.InetAddress;
import java.net.UnknownHostException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/**
 * Segura quem tenta adivinhar senhas ou criar contas em massa.
 * Fica na memória: zera quando o back reinicia. Com mais de um servidor, leve isto para o banco.
 */
@Component
public class LimiteDeTentativas {
    private static final Duration PAUSA_DO_LOGIN = Duration.ofMinutes(15);
    private static final Duration PAUSA_DO_CADASTRO = Duration.ofHours(1);

    private record Regra(String chave, int maximo, Duration pausa) {}

    private record Contagem(int vezes, Instant fim) {}

    private final Clock relogio;
    private final Map<String, Contagem> contagens = new HashMap<>();
    private Instant proximaLimpeza = Instant.MIN;

    public LimiteDeTentativas() {
        this(Clock.systemUTC());
    }

    LimiteDeTentativas(Clock relogio) {
        this.relogio = relogio;
    }

    /** Conta a tentativa antes de conferir a senha, para muitas ao mesmo tempo não passarem juntas. */
    public void antesDoLogin(String email, String endereco) {
        contar(regrasDoLogin(email, rede(endereco)));
    }

    /** Senha certa não conta como tentativa. */
    public synchronized void loginDeuCerto(String email, String endereco) {
        List<Regra> regras = regrasDoLogin(email, rede(endereco));
        contagens.remove(regras.getFirst().chave());
        for (Regra r : regras.subList(1, regras.size())) {
            contagens.computeIfPresent(r.chave(), (chave, c) -> c.vezes() <= 1 ? null : new Contagem(c.vezes() - 1, c.fim()));
        }
    }

    public void antesDoCadastro(String endereco) {
        contar(List.of(new Regra("cadastro " + rede(endereco), 10, PAUSA_DO_CADASTRO)));
    }

    private static List<Regra> regrasDoLogin(String email, String rede) {
        return List.of(
                // Junto com o endereço, para ninguém trancar a conta de outra pessoa só errando a senha dela.
                new Regra("login " + rede + " " + email, 5, PAUSA_DO_LOGIN),
                // Uma senha comum testada em muitas contas.
                new Regra("rede " + rede, 30, PAUSA_DO_LOGIN),
                // Uma conta atacada de muitos lugares.
                new Regra("email " + email, 50, PAUSA_DO_LOGIN));
    }

    private synchronized void contar(List<Regra> regras) {
        Instant agora = relogio.instant();
        if (!agora.isBefore(proximaLimpeza)) {
            contagens.values().removeIf(c -> !agora.isBefore(c.fim()));
            proximaLimpeza = agora.plus(Duration.ofMinutes(1));
        }
        for (Regra r : regras) {
            Contagem c = contagens.get(r.chave());
            if (c != null && agora.isBefore(c.fim()) && c.vezes() >= r.maximo()) {
                long minutos = Duration.between(agora, c.fim()).plusSeconds(59).toMinutes();
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                        "Foram muitas tentativas seguidas. Respire um pouco e tente de novo em "
                                + (minutos == 1 ? "1 minuto." : minutos + " minutos."));
            }
        }
        for (Regra r : regras) {
            contagens.compute(r.chave(), (chave, c) -> {
                boolean nova = c == null || !agora.isBefore(c.fim());
                int vezes = nova ? 1 : c.vezes() + 1;
                // A pausa inteira começa na última tentativa permitida.
                return new Contagem(vezes, nova || vezes == r.maximo() ? agora.plus(r.pausa()) : c.fim());
            });
        }
    }

    /** No IPv6, uma mesma casa tem um bloco /64 inteiro de endereços: conta todos como um só. */
    private static String rede(String endereco) {
        if (endereco == null || !endereco.contains(":")) {
            return String.valueOf(endereco);
        }
        try {
            byte[] bytes = InetAddress.getByName(endereco).getAddress();
            return bytes.length == 16 ? Arrays.toString(Arrays.copyOf(bytes, 8)) : endereco;
        } catch (UnknownHostException e) {
            return endereco;
        }
    }
}
