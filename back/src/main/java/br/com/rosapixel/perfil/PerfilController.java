package br.com.rosapixel.perfil;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/**
 * As perguntas moram no front (perguntas.ts). Aqui cada resposta é guardada pelo nome da pergunta,
 * então dá para criar perguntas novas sem mexer no back.
 */
@RestController
@RequestMapping("/api/perfil")
public class PerfilController {
    public record PerfilResposta(boolean respondido, Map<String, List<String>> respostas) {}

    public record PerfilDados(
            @NotNull(message = "Faltaram as respostas.") @Size(max = 12, message = "São perguntas demais.")
            Map<@NotBlank @Size(max = 40) String,
                @NotNull @Size(max = 12, message = "São respostas demais.") List<@NotBlank @Size(max = 300, message = "Tente resumir essa resposta.") String>> respostas) {}

    private final PerfilRepository perfis;
    private final JsonMapper json;

    public PerfilController(PerfilRepository perfis, JsonMapper json) {
        this.perfis = perfis;
        this.json = json;
    }

    @GetMapping
    PerfilResposta ver(@AuthenticationPrincipal Jwt quem) {
        return perfis.findById(UUID.fromString(quem.getSubject()))
                .map(p -> new PerfilResposta(true, json.readValue(p.getRespostas(), new TypeReference<Map<String, List<String>>>() {})))
                .orElse(new PerfilResposta(false, Map.of()));
    }

    @PutMapping
    PerfilResposta salvar(@AuthenticationPrincipal Jwt quem, @Valid @RequestBody PerfilDados dados) {
        perfis.save(new Perfil(UUID.fromString(quem.getSubject()), json.writeValueAsString(dados.respostas())));
        return new PerfilResposta(true, dados.respostas());
    }
}
