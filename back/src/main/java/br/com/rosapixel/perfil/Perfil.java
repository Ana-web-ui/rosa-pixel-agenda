package br.com.rosapixel.perfil;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.UUID;

/** As respostas das perguntas iniciais. */
@Entity
public class Perfil {
    @Id
    private UUID usuarioId;
    private String respostas;
    private Instant respondidoEm;

    protected Perfil() {}

    public Perfil(UUID usuarioId, String respostas) {
        this.usuarioId = usuarioId;
        this.respostas = respostas;
        this.respondidoEm = Instant.now();
    }

    public String getRespostas() { return respostas; }
}
