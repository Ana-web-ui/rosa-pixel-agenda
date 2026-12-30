package br.com.rosapixel.usuario;

import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/** Confere se o token que o botão do Google entregou é verdadeiro e foi feito para este app. */
@Service
public class GoogleService {
    private static final List<String> EMISSORES = List.of("https://accounts.google.com", "accounts.google.com");

    private final String clientId;
    private final NimbusJwtDecoder decoder =
            NimbusJwtDecoder.withJwkSetUri("https://www.googleapis.com/oauth2/v3/certs").build();

    public GoogleService(@Value("${rosapixel.google-client-id}") String clientId) {
        this.clientId = clientId;
    }

    public Jwt conferir(String credencial) {
        if (clientId.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "A entrada com Google não está configurada.");
        }
        try {
            // O decoder já confere a assinatura e a validade.
            Jwt token = decoder.decode(credencial);
            boolean paraEsteApp = token.getAudience() != null && token.getAudience().contains(clientId);
            boolean doGoogle = EMISSORES.contains(token.getClaimAsString("iss"));
            boolean emailConfirmado = Boolean.TRUE.equals(token.getClaimAsBoolean("email_verified"));
            if (paraEsteApp && doGoogle && emailConfirmado) {
                return token;
            }
        } catch (JwtException e) {
            // cai no erro abaixo
        }
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Não consegui confirmar sua conta do Google. Tente de novo.");
    }
}
