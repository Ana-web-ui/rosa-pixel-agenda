package br.com.rosapixel.usuario;

import br.com.rosapixel.usuario.ContaService.Sessao;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class ContaController {
    public record Cadastro(
            @NotBlank(message = "Como você quer ser chamada?") @Size(max = 80, message = "Esse nome é longo demais.") String nome,
            @NotBlank(message = "Faltou o e-mail.") @Email(message = "Esse e-mail parece incompleto.") @Size(max = 254, message = "Esse e-mail é longo demais.") String email,
            @NotNull(message = "Faltou a senha.") @Size(min = 8, max = 72, message = "A senha precisa ter de 8 a 72 caracteres.") String senha) {}

    public record Login(@NotBlank(message = "Faltou o e-mail.") @Size(max = 254, message = "Esse e-mail é longo demais.") String email, @NotBlank(message = "Faltou a senha.") String senha) {}

    public record LoginGoogle(@NotBlank(message = "Faltou a resposta do Google.") String credencial) {}

    private final ContaService contas;

    public ContaController(ContaService contas) {
        this.contas = contas;
    }

    @PostMapping("/auth/cadastro")
    @ResponseStatus(HttpStatus.CREATED)
    Sessao cadastrar(@Valid @RequestBody Cadastro c, HttpServletRequest pedido) {
        return contas.cadastrar(c.nome(), c.email(), c.senha(), pedido.getRemoteAddr());
    }

    @PostMapping("/auth/login")
    Sessao entrar(@Valid @RequestBody Login l, HttpServletRequest pedido) {
        return contas.entrar(l.email(), l.senha(), pedido.getRemoteAddr());
    }

    @PostMapping("/auth/google")
    Sessao entrarComGoogle(@Valid @RequestBody LoginGoogle l) {
        return contas.entrarComGoogle(l.credencial());
    }

    @DeleteMapping("/conta")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void apagar(@AuthenticationPrincipal Jwt quem) {
        contas.apagar(UUID.fromString(quem.getSubject()));
    }
}
