package br.com.rosapixel.tarefa;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/tarefas")
public class TarefaController {
    public record NovasTarefas(
            @NotEmpty(message = "Não veio nenhuma tarefa.") @Size(max = 40, message = "São tarefas demais de uma vez.")
            List<@NotNull @Valid TarefaDados> tarefas) {}

    private final TarefaService service;

    public TarefaController(TarefaService service) {
        this.service = service;
    }

    @GetMapping
    List<TarefaResposta> listar(@AuthenticationPrincipal Jwt quem) {
        return service.listar(id(quem));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    List<TarefaResposta> criar(@AuthenticationPrincipal Jwt quem, @Valid @RequestBody NovasTarefas novas) {
        return service.criar(id(quem), novas.tarefas());
    }

    @PutMapping("/{tarefa}")
    TarefaResposta atualizar(@AuthenticationPrincipal Jwt quem, @PathVariable("tarefa") UUID tarefa, @Valid @RequestBody TarefaDados dados) {
        return service.atualizar(id(quem), tarefa, dados);
    }

    @DeleteMapping("/{tarefa}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void apagar(@AuthenticationPrincipal Jwt quem, @PathVariable("tarefa") UUID tarefa) {
        service.apagar(id(quem), tarefa);
    }

    private static UUID id(Jwt quem) {
        return UUID.fromString(quem.getSubject());
    }
}
