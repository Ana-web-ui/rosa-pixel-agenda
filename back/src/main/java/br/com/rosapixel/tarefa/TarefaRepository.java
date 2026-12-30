package br.com.rosapixel.tarefa;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TarefaRepository extends JpaRepository<Tarefa, UUID> {
    @EntityGraph(attributePaths = "passos")
    List<Tarefa> findAllByUsuarioIdOrderByCriadaEm(UUID usuarioId);

    // Sempre busca pelo dono junto: ninguém mexe na tarefa de outra pessoa.
    Optional<Tarefa> findByIdAndUsuarioId(UUID id, UUID usuarioId);
}
