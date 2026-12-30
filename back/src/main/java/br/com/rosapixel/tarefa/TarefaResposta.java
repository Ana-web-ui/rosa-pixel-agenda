package br.com.rosapixel.tarefa;

import br.com.rosapixel.tarefa.TarefaDados.PassoDados;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

public record TarefaResposta(
        UUID id, String titulo, String primeiroPasso, LocalDate dia, LocalTime hora, int peso,
        List<PassoDados> passos, Instant feitaEm, Instant criadaEm) {

    static TarefaResposta de(Tarefa t) {
        return new TarefaResposta(t.getId(), t.getTitulo(), t.getPrimeiroPasso(), t.getDia(), t.getHora(), t.getPeso(),
                t.getPassos().stream().map(p -> new PassoDados(p.getTexto(), p.isFeito())).toList(),
                t.getFeitaEm(), t.getCriadaEm());
    }
}
