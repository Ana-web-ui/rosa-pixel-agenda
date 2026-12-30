package br.com.rosapixel.tarefa;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
public class Tarefa {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;
    private UUID usuarioId;
    private String titulo;
    private String primeiroPasso;
    private LocalDate dia;
    private LocalTime hora;
    private int peso;
    private Instant feitaEm;
    private Instant criadaEm;

    @ElementCollection
    @CollectionTable(name = "tarefa_passo", joinColumns = @JoinColumn(name = "tarefa_id"))
    @OrderColumn(name = "posicao")
    private List<Passo> passos = new ArrayList<>();

    protected Tarefa() {}

    public Tarefa(UUID usuarioId, TarefaDados dados) {
        this.usuarioId = usuarioId;
        this.criadaEm = Instant.now();
        atualizar(dados);
    }

    public final void atualizar(TarefaDados d) {
        titulo = d.titulo().trim();
        primeiroPasso = d.primeiroPasso() == null ? "" : d.primeiroPasso().trim();
        dia = d.dia();
        hora = d.dia() == null ? null : d.hora();
        peso = d.peso();
        // Guarda o momento em que foi feita; editar depois não muda a data da flor.
        feitaEm = d.feita() ? (feitaEm == null ? Instant.now() : feitaEm) : null;
        passos.clear();
        if (d.passos() != null) {
            d.passos().forEach(p -> passos.add(new Passo(p.texto().trim(), p.feito())));
        }
    }

    public UUID getId() { return id; }
    public String getTitulo() { return titulo; }
    public String getPrimeiroPasso() { return primeiroPasso; }
    public LocalDate getDia() { return dia; }
    public LocalTime getHora() { return hora; }
    public int getPeso() { return peso; }
    public Instant getFeitaEm() { return feitaEm; }
    public Instant getCriadaEm() { return criadaEm; }
    public List<Passo> getPassos() { return passos; }
}
