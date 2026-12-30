package br.com.rosapixel.usuario;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

class LimiteDeTentativasTest {
    private Instant agora = Instant.parse("2030-01-10T12:00:00Z");
    private final LimiteDeTentativas limite = new LimiteDeTentativas(new Clock() {
        @Override public Instant instant() { return agora; }
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zona) { return this; }
    });

    @Test
    void pausaDepoisDeCincoErrosELiberaEmQuinzeMinutos() {
        errar(5, "ana@exemplo.com", "1.1.1.1");
        assertEquals("Foram muitas tentativas seguidas. Respire um pouco e tente de novo em 15 minutos.",
                recusa(() -> limite.antesDoLogin("ana@exemplo.com", "1.1.1.1")));
        agora = agora.plus(Duration.ofMinutes(14)).plusSeconds(30);
        assertEquals("Foram muitas tentativas seguidas. Respire um pouco e tente de novo em 1 minuto.",
                recusa(() -> limite.antesDoLogin("ana@exemplo.com", "1.1.1.1")));
        agora = agora.plusSeconds(30);
        errar(5, "ana@exemplo.com", "1.1.1.1");
    }

    @Test
    void errosDeOutroLugarNaoTrancamAConta() {
        errar(5, "ana@exemplo.com", "1.1.1.1");
        limite.antesDoLogin("ana@exemplo.com", "2.2.2.2");
    }

    @Test
    void senhaCertaZeraOsErrosENaoGastaTentativas() {
        for (int i = 0; i < 100; i++) {
            limite.antesDoLogin("ana@exemplo.com", "1.1.1.1");
            limite.loginDeuCerto("ana@exemplo.com", "1.1.1.1");
        }
        errar(4, "ana@exemplo.com", "1.1.1.1");
        limite.antesDoLogin("ana@exemplo.com", "1.1.1.1");
        limite.loginDeuCerto("ana@exemplo.com", "1.1.1.1");
        errar(5, "ana@exemplo.com", "1.1.1.1");
    }

    @Test
    void seguraMuitasContasDoMesmoLugar() {
        for (int i = 0; i < 30; i++) {
            limite.antesDoLogin("pessoa" + i + "@exemplo.com", "1.1.1.1");
        }
        recusa(() -> limite.antesDoLogin("outra@exemplo.com", "1.1.1.1"));
        limite.antesDoLogin("outra@exemplo.com", "2.2.2.2");
    }

    @Test
    void seguraUmaContaAtacadaDeMuitosLugares() {
        for (int i = 0; i < 50; i++) {
            limite.antesDoLogin("ana@exemplo.com", "1.1.1." + i);
        }
        recusa(() -> limite.antesDoLogin("ana@exemplo.com", "2.2.2.2"));
    }

    @Test
    void trataOBlocoDeIpv6ComoUmLugarSo() {
        for (int i = 1; i <= 10; i++) {
            limite.antesDoCadastro("2001:db8:0:1::" + i);
        }
        recusa(() -> limite.antesDoCadastro("2001:db8:0:1::ffff"));
        limite.antesDoCadastro("2001:db8:0:2::1");
    }

    private void errar(int vezes, String email, String endereco) {
        for (int i = 0; i < vezes; i++) {
            limite.antesDoLogin(email, endereco);
        }
    }

    private static String recusa(Runnable acao) {
        ResponseStatusException e = assertThrows(ResponseStatusException.class, acao::run);
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, e.getStatusCode());
        return e.getReason();
    }
}
