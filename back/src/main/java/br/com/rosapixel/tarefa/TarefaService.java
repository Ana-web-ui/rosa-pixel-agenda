package br.com.rosapixel.tarefa;

import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional
public class TarefaService {
    private final TarefaRepository tarefas;

    public TarefaService(TarefaRepository tarefas) {
        this.tarefas = tarefas;
    }

    @Transactional(readOnly = true)
    public List<TarefaResposta> listar(UUID usuario) {
        return tarefas.findAllByUsuarioIdOrderByCriadaEm(usuario).stream().map(TarefaResposta::de).toList();
    }

    public List<TarefaResposta> criar(UUID usuario, List<TarefaDados> novas) {
        List<Tarefa> salvas = tarefas.saveAll(novas.stream().map(d -> new Tarefa(usuario, d)).toList());
        return salvas.stream().map(TarefaResposta::de).toList();
    }

    public TarefaResposta atualizar(UUID usuario, UUID id, TarefaDados dados) {
        Tarefa t = buscar(usuario, id);
        t.atualizar(dados);
        return TarefaResposta.de(t);
    }

    public void apagar(UUID usuario, UUID id) {
        tarefas.delete(buscar(usuario, id));
    }

    private Tarefa buscar(UUID usuario, UUID id) {
        return tarefas.findByIdAndUsuarioId(id, usuario)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Não achei essa tarefa."));
    }
}
