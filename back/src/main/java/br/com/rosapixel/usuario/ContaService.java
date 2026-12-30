package br.com.rosapixel.usuario;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ContaService {
    public record Sessao(String token, String nome) {}

    private static final Duration VALIDADE = Duration.ofDays(7);

    private final UsuarioRepository usuarios;
    private final PasswordEncoder senhas;
    private final JwtEncoder tokens;
    private final GoogleService google;
    private final LimiteDeTentativas limite;
    private final String hashFalso;

    public ContaService(UsuarioRepository usuarios, PasswordEncoder senhas, JwtEncoder tokens, GoogleService google,
            LimiteDeTentativas limite) {
        this.usuarios = usuarios;
        this.senhas = senhas;
        this.tokens = tokens;
        this.google = google;
        this.limite = limite;
        this.hashFalso = senhas.encode(UUID.randomUUID().toString());
    }

    public Sessao cadastrar(String nome, String email, String senha, String endereco) {
        limite.antesDoCadastro(endereco);
        // O BCrypt aceita até 72 bytes, e uma letra com acento ocupa 2.
        if (senha.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Essa senha é longa demais.");
        }
        if (usuarios.findByEmail(normalizar(email)).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Já existe uma conta com esse e-mail.");
        }
        return abrir(usuarios.save(new Usuario(nome.trim(), normalizar(email), senhas.encode(senha), null)));
    }

    public Sessao entrar(String email, String senha, String endereco) {
        limite.antesDoLogin(normalizar(email), endereco);
        Usuario u = usuarios.findByEmail(normalizar(email)).orElse(null);
        // Compara mesmo sem conta, para o tempo de resposta não revelar quem é cadastrado.
        String hash = u != null && u.getSenhaHash() != null ? u.getSenhaHash() : hashFalso;
        if (!senhas.matches(senha, hash) || u == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "E-mail ou senha não conferem.");
        }
        limite.loginDeuCerto(normalizar(email), endereco);
        return abrir(u);
    }

    public Sessao entrarComGoogle(String credencial) {
        Jwt dados = google.conferir(credencial);
        Usuario conhecido = usuarios.findByGoogleId(dados.getSubject()).orElse(null);
        if (conhecido != null) {
            return abrir(conhecido);
        }
        String email = normalizar(dados.getClaimAsString("email"));
        // Não junta as contas sozinho: o e-mail da conta com senha nunca foi confirmado,
        // e alguém poderia ter usado o e-mail de outra pessoa.
        if (usuarios.findByEmail(email).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Esse e-mail já tem conta com senha. Entre com ela.");
        }
        String nome = dados.getClaimAsString("given_name");
        if (nome == null || nome.isBlank()) {
            nome = email.substring(0, email.indexOf('@'));
        }
        nome = nome.substring(0, Math.min(80, nome.length()));
        return abrir(usuarios.save(new Usuario(nome, email, null, dados.getSubject())));
    }

    /** Apaga a conta; o banco apaga junto o perfil e as tarefas (on delete cascade). */
    public void apagar(UUID id) {
        usuarios.deleteById(id);
    }

    private Sessao abrir(Usuario u) {
        Instant agora = Instant.now();
        JwtClaimsSet dados = JwtClaimsSet.builder()
                .subject(u.getId().toString())
                .issuedAt(agora)
                .expiresAt(agora.plus(VALIDADE))
                .build();
        JwsHeader cabecalho = JwsHeader.with(MacAlgorithm.HS256).build();
        return new Sessao(tokens.encode(JwtEncoderParameters.from(cabecalho, dados)).getTokenValue(), u.getNome());
    }

    private static String normalizar(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
