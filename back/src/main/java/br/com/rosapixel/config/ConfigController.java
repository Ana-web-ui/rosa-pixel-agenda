package br.com.rosapixel.config;

import br.com.rosapixel.ia.IaService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** O que o front precisa saber antes do login. Nada aqui é segredo. */
@RestController
public class ConfigController {
    public record ConfigPublica(String googleClientId, boolean ia) {}

    private final ConfigPublica config;

    public ConfigController(@Value("${rosapixel.google-client-id}") String googleClientId, IaService ia) {
        this.config = new ConfigPublica(googleClientId, ia.ligada());
    }

    @GetMapping("/api/config")
    ConfigPublica config() {
        return config;
    }
}
