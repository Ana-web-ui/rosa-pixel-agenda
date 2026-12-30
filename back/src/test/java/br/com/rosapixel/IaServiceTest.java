package br.com.rosapixel;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import br.com.rosapixel.ia.IaService;
import br.com.rosapixel.perfil.PerfilRepository;
import com.sun.net.httpserver.HttpServer;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;

/** Conversa com uma IA de mentira, no próprio computador. Não gasta nada. */
class IaServiceTest {
    private final JsonMapper json = JsonMapper.builder().build();
    private HttpServer servidor;
    private String resposta;
    private int pedidos;

    @BeforeEach
    void ligar() throws Exception {
        servidor = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        servidor.createContext("/v1/messages", troca -> {
            pedidos++;
            troca.getRequestBody().readAllBytes();
            byte[] corpo = resposta.getBytes(StandardCharsets.UTF_8);
            troca.getResponseHeaders().add("Content-Type", "application/json");
            troca.sendResponseHeaders(200, corpo.length);
            troca.getResponseBody().write(corpo);
            troca.close();
        });
        servidor.start();
    }

    @AfterEach
    void desligar() {
        servidor.stop(0);
    }

    @Test
    void naoPerdeTarefasDepoisDaQuadragesima() {
        resposta = responder("end_turn", json.writeValueAsString(Collections.nCopies(55, Map.of("titulo", "Comprar pão"))));
        assertEquals(55, servico(30, 500).organizar(UUID.randomUUID(), "lista", LocalDateTime.now()).size());
    }

    @Test
    void respostaCortadaPedeParaDividirOTexto() {
        resposta = responder("max_tokens", "[{\"titulo\":\"Comprar pão\"},{\"titu");
        IaService ia = servico(30, 500);
        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> ia.organizar(UUID.randomUUID(), "lista", LocalDateTime.now()));
        assertEquals("Ficou coisa demais para uma vez só. Tente em duas partes.", e.getReason());
    }

    @Test
    void limitaPorPessoaETambemNoTotal() {
        resposta = responder("end_turn", "[\"Pegar o cesto\"]");
        IaService ia = servico(2, 3);
        UUID ana = UUID.randomUUID();
        ia.quebrar(ana, "Lavar a roupa");
        ia.quebrar(ana, "Lavar a roupa");
        recusa(ia, ana);
        // O pedido recusado da Ana não gasta o total.
        ia.quebrar(UUID.randomUUID(), "Lavar a roupa");
        recusa(ia, UUID.randomUUID());
        assertEquals(3, pedidos);
    }

    private static void recusa(IaService ia, UUID quem) {
        ResponseStatusException e = assertThrows(ResponseStatusException.class, () -> ia.quebrar(quem, "Lavar a roupa"));
        assertEquals(HttpStatus.TOO_MANY_REQUESTS, e.getStatusCode());
    }

    private IaService servico(int limiteDiario, int limiteGeral) {
        PerfilRepository perfis = mock(PerfilRepository.class);
        when(perfis.findById(any())).thenReturn(Optional.empty());
        String url = "http://" + servidor.getAddress().getAddress().getHostAddress() + ":" + servidor.getAddress().getPort();
        return new IaService(perfis, json, "chave-de-teste", "modelo-de-teste", limiteDiario, limiteGeral, url);
    }

    private String responder(String motivo, String texto) {
        return json.writeValueAsString(Map.of("stop_reason", motivo, "content", List.of(Map.of("type", "text", "text", texto))));
    }
}
