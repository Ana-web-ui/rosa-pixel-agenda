package br.com.rosapixel.tarefa;

import jakarta.persistence.Embeddable;

@Embeddable
public class Passo {
    private String texto;
    private boolean feito;

    protected Passo() {}

    public Passo(String texto, boolean feito) {
        this.texto = texto;
        this.feito = feito;
    }

    public String getTexto() { return texto; }
    public boolean isFeito() { return feito; }
}
