package br.com.rosapixel.usuario;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.UUID;

@Entity
public class Usuario {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;
    private String nome;
    private String email;
    private String senhaHash;
    private String googleId;
    private Instant criadoEm;

    protected Usuario() {}

    public Usuario(String nome, String email, String senhaHash, String googleId) {
        this.nome = nome;
        this.email = email;
        this.senhaHash = senhaHash;
        this.googleId = googleId;
        this.criadoEm = Instant.now();
    }

    public UUID getId() { return id; }
    public String getNome() { return nome; }
    public String getSenhaHash() { return senhaHash; }
}
