package br.com.rosapixel.tarefa;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

/** O que o front envia para criar ou mudar uma tarefa. */
public record TarefaDados(
        @NotBlank(message = "A tarefa precisa de um nome.") @Size(max = 160, message = "Tente um nome mais curto.") String titulo,
        @Size(max = 200, message = "Tente um primeiro passo mais curto.") String primeiroPasso,
        LocalDate dia,
        LocalTime hora,
        @Min(1) @Max(3) int peso,
        boolean feita,
        @Size(max = 12, message = "São passos demais.") List<@NotNull @Valid PassoDados> passos) {

    public record PassoDados(@NotBlank(message = "Esse passo está vazio.") @Size(max = 200, message = "Tente um passo mais curto.") String texto, boolean feito) {}
}
