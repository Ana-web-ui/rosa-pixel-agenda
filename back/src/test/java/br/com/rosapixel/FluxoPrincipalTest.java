package br.com.rosapixel;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:teste;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "rosapixel.ia.chave="
})
@AutoConfigureMockMvc
class FluxoPrincipalTest {
    @Autowired MockMvc mvc;
    @Autowired JsonMapper json;

    @Test
    void semLoginNaoEntra() throws Exception {
        mvc.perform(get("/api/tarefas")).andExpect(status().isUnauthorized());
    }

    @Test
    void cadaPessoaVeSoAsSuasTarefas() throws Exception {
        String ana = cadastrar("ana@exemplo.com");
        String bia = cadastrar("bia@exemplo.com");

        String criada = mvc.perform(corpo(post("/api/tarefas"), ana,
                        "{\"tarefas\":[{\"titulo\":\"Lavar a roupa\",\"dia\":\"2030-01-02\",\"hora\":\"15:00\",\"peso\":2,\"feita\":false,\"passos\":[{\"texto\":\"Pegar o cesto\",\"feito\":false}]}]}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String id = json.readTree(criada).get(0).path("id").asString("");

        mvc.perform(get("/api/tarefas").header("Authorization", bia))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));

        String feita = "{\"titulo\":\"Lavar a roupa\",\"peso\":2,\"feita\":true,\"passos\":[]}";
        mvc.perform(corpo(put("/api/tarefas/" + id), bia, feita)).andExpect(status().isNotFound());
        mvc.perform(corpo(put("/api/tarefas/" + id), ana, feita))
                .andExpect(status().isOk()).andExpect(jsonPath("$.feitaEm").isNotEmpty());
    }

    @Test
    void guardaOPerfil() throws Exception {
        String ana = cadastrar("perfil@exemplo.com");
        mvc.perform(get("/api/perfil").header("Authorization", ana)).andExpect(jsonPath("$.respondido").value(false));
        mvc.perform(corpo(put("/api/perfil"), ana, "{\"respostas\":{\"nao_gosta\":[\"Listas longas\"]}}")).andExpect(status().isOk());
        mvc.perform(get("/api/perfil").header("Authorization", ana))
                .andExpect(jsonPath("$.respondido").value(true))
                .andExpect(jsonPath("$.respostas.nao_gosta[0]").value("Listas longas"));
    }

    @Test
    void contaApagadaPerdeOAcessoNaHora() throws Exception {
        String ana = cadastrar("apagada@exemplo.com");
        mvc.perform(delete("/api/conta").header("Authorization", ana)).andExpect(status().isNoContent());
        mvc.perform(get("/api/perfil").header("Authorization", ana)).andExpect(status().isUnauthorized());
        mvc.perform(corpo(post("/api/ia/quebrar"), ana, "{\"titulo\":\"Lavar a roupa\"}")).andExpect(status().isUnauthorized());
    }

    @Test
    void aceitaOProprioSiteAtrasDeUmProxy() throws Exception {
        String login = "{\"email\":\"ninguem@exemplo.com\",\"senha\":\"senha-de-teste\"}";
        // 401 é a senha errada: o pedido passou pelo CORS.
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(login)
                        .header("Origin", "https://app.exemplo.com")
                        .header("X-Forwarded-Proto", "https").header("X-Forwarded-Host", "app.exemplo.com"))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(login)
                        .header("Origin", "https://outro.exemplo.com")
                        .header("X-Forwarded-Proto", "https").header("X-Forwarded-Host", "app.exemplo.com"))
                .andExpect(status().isForbidden());
    }

    @Test
    void senhaErradaMuitasVezesPedeUmaPausaSoParaQuemErrou() throws Exception {
        cadastrar("pausa@exemplo.com");
        for (int i = 0; i < 5; i++) {
            mvc.perform(login("pausa@exemplo.com", "senha-errada", "203.0.113.1")).andExpect(status().isUnauthorized());
        }
        mvc.perform(login(" PAUSA@exemplo.com", "senha-de-teste", "203.0.113.1"))
                .andExpect(status().isTooManyRequests()).andExpect(jsonPath("$.mensagem").isNotEmpty());
        mvc.perform(login("pausa@exemplo.com", "senha-de-teste", "203.0.113.2")).andExpect(status().isOk());
    }

    @Test
    void limitaCadastrosDoMesmoLugar() throws Exception {
        for (int i = 0; i <= 10; i++) {
            mvc.perform(post("/api/auth/cadastro").header("X-Forwarded-For", "203.0.113.3").contentType(MediaType.APPLICATION_JSON)
                            .content("{\"nome\":\"Teste\",\"email\":\"massa" + i + "@exemplo.com\",\"senha\":\"senha-de-teste\"}"))
                    .andExpect(i < 10 ? status().isCreated() : status().isTooManyRequests());
        }
    }

    private static MockHttpServletRequestBuilder login(String email, String senha, String endereco) {
        return post("/api/auth/login").header("X-Forwarded-For", endereco).contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"senha\":\"" + senha + "\"}");
    }

    private String cadastrar(String email) throws Exception {
        String resposta = mvc.perform(post("/api/auth/cadastro").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Teste\",\"email\":\"" + email + "\",\"senha\":\"senha-de-teste\"}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return "Bearer " + json.readTree(resposta).path("token").asString("");
    }

    private static MockHttpServletRequestBuilder corpo(MockHttpServletRequestBuilder pedido, String token, String corpo) {
        return pedido.header("Authorization", token).contentType(MediaType.APPLICATION_JSON).content(corpo);
    }
}
