package br.com.rosapixel.ia;

import br.com.rosapixel.tarefa.TarefaDados;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/ia")
public class IaController {
    /** "agora" vem do celular da pessoa, para a data ser a do fuso dela. */
    public record Desabafo(
            @NotBlank(message = "Escreva alguma coisa primeiro.") @Size(max = 4000, message = "Ficou bem longo. Tente em duas partes.") String texto,
            @NotNull(message = "Faltou a data.") LocalDateTime agora) {}

    public record Quebra(@NotBlank(message = "Faltou a tarefa.") @Size(max = 160, message = "Tente um nome mais curto.") String titulo) {}

    private final IaService ia;

    public IaController(IaService ia) {
        this.ia = ia;
    }

    @PostMapping("/organizar")
    List<TarefaDados> organizar(@AuthenticationPrincipal Jwt quem, @Valid @RequestBody Desabafo d) {
        return ia.organizar(UUID.fromString(quem.getSubject()), d.texto(), d.agora());
    }

    @PostMapping("/quebrar")
    List<String> quebrar(@AuthenticationPrincipal Jwt quem, @Valid @RequestBody Quebra q) {
        return ia.quebrar(UUID.fromString(quem.getSubject()), q.titulo());
    }
}
