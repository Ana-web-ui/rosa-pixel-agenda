# Rosa Pixel

Uma agenda gentil: uma coisa de cada vez, no seu ritmo.

- `front`: Angular 22, instalável no celular (PWA)
- `back`: Java 21 e Spring Boot 4.1
- Banco: PostgreSQL, ou H2 em arquivo para testar sem instalar nada

## Rodar no computador

Precisa de Java 21 e Node 24 (a partir do 24.15) ou 22 (a partir do 22.22.3).

**1. Back** (porta 8080)

Pelo IntelliJ: abra a pasta `back`, escreva `h2` em *Active profiles* na configuração de execução e rode `RosaPixelApplication`.

Pelo terminal, sem precisar instalar o Maven:

```powershell
cd back
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=h2"
```

O perfil `h2` guarda os dados na pasta `back/dados`. Para usar PostgreSQL, com o Docker aberto, rode `docker compose up -d` dentro de `back` e depois `.\mvnw.cmd spring-boot:run`, sem o perfil.

Na primeira vez, o `mvnw` baixa o Maven sozinho. Se ele reclamar de `JAVA_HOME`, mostre onde está o Java antes de rodar, por exemplo: `$env:JAVA_HOME = "C:\caminho\do\jdk"`. No Linux e no Mac, troque `.\mvnw.cmd` por `sh mvnw`.

**2. Front** (porta 4200), em outro terminal

```powershell
cd front
npm install
npm start
```

Abra http://localhost:4200.

**Testes:** `.\mvnw.cmd test` no back, `npm test` no front.

## Ligar a IA e o Google

Sem isso o app funciona: dá para guardar tarefas sem IA e entrar com e-mail e senha. As chaves ficam em variáveis de ambiente, nunca no código nem no Git.

| Variável | Para que serve |
| --- | --- |
| `ANTHROPIC_API_KEY` | Liga a IA. A chave é criada em platform.claude.com e o uso é pago à parte. |
| `IA_MODELO` | Modelo da IA. Padrão: `claude-haiku-5-5` |
| `IA_LIMITE_DIARIO` | Pedidos de IA por pessoa por dia. Padrão: 30 |
| `IA_LIMITE_GERAL` | Pedidos de IA por dia somando todas as pessoas, para segurar o gasto. Padrão: 500 |
| `GOOGLE_CLIENT_ID` | Mostra o botão do Google |
| `JWT_SEGREDO` | Assina o login. Use 32 caracteres ou mais. Sem ele, todo mundo precisa entrar de novo quando o back reinicia. |
| `BANCO_URL`, `BANCO_USUARIO`, `BANCO_SENHA` | PostgreSQL de produção |
| `ORIGENS` | Endereço do front, se ele ficar em outro domínio |

No PowerShell, antes de ligar o back: `$env:GOOGLE_CLIENT_ID = "..."`

Para o Google: no Google Cloud Console, crie um *OAuth client ID* do tipo *Web application* e coloque `http://localhost` e `http://localhost:4200` em *Authorized JavaScript origins*. Depois acrescente o endereço do site publicado.

## Onde mexer

- Perguntas iniciais: `front/src/app/perfil/perguntas.ts`. Basta acrescentar uma pergunta; a tela, o banco e a IA já entendem.
- O que a IA recebe: `back/src/main/java/br/com/rosapixel/ia/IaService.java`
- Regras do dia (energia, o que mostrar): `front/src/app/hoje/agenda.ts`
- Cores: `front/src/styles.css`

## Instalar no celular

A instalação só funciona no site publicado, com HTTPS. `npm run build` gera o front em `front/dist/rosa-pixel/browser`. O mais simples é publicar front e back no mesmo domínio, com `/api` apontando para o back e os outros endereços caindo em `index.html`.

O proxy precisa enviar ao back os cabeçalhos `X-Forwarded-Proto` e `X-Forwarded-Host`, trocando os que vierem de fora. Sem eles, entrar e salvar dão erro 403; nesse caso, coloque o endereço do site em `ORIGENS` (por exemplo, `https://app.exemplo.com`).

Envie também o `X-Forwarded-For`, só com o endereço de quem fez o pedido e sem aproveitar o que veio de fora. É com ele que o back limita as tentativas: 5 senhas erradas pedem uma pausa de 15 minutos, e cada endereço cria até 10 contas por hora. Sem ele, todo mundo conta como uma pessoa só.

Um texto longo pode levar até 2 minutos na IA, então deixe o tempo limite do proxy acima disso.

- Android: abrir o link no Chrome e tocar em *Instalar app*
- iPhone: abrir no Safari, *Compartilhar*, *Adicionar à Tela de Início*

## Antes de abrir para outras pessoas

Ainda falta: recuperar senha, confirmar e-mail, enviar lembretes e escrever a política de privacidade (a Play Store exige).
