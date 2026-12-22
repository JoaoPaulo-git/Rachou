# Rachou

Racha as contas da viagem com a turma, sem fazer conta na fila do caixa.

- **Cupom fiscal lido pelo Claude:** tire a foto, o app lista os itens e você marca quem consumiu cada um.
- **Divisão igual** por pessoa ou por casal (ex.: Airbnb por quarto).
- **Quem deve a quem**, compra por compra, com as compensações entre duas pessoas; ou o modo "Menos Pix".
- **Chave Pix** de cada um, pronta para copiar e colar no banco.
- **Hospedagem** no início: check-in, endereço, código, Wi-Fi, valor por casal. O Claude preenche a partir do e-mail de confirmação ou de um print.
- **Lista de mercado** compartilhada, que vira despesa com um toque.
- **Casais e grupos** (ex.: "Amigos") para marcar participantes rápido.

- **Conta para cada pessoa:** login com e-mail e senha (ou Google). Cada um vê todas as suas viagens em **Minhas viagens**, cria quantas quiser e entra nas da turma com um código.

## Como funciona

| Parte | Onde roda |
|---|---|
| `index.html` | A página do app (sem build). |
| `assets/app.js`, `assets/app.css` | Dentro da viagem: despesas, cupom, acertos, mercado, turma. |
| `assets/conta.js` | Login, "Minhas viagens", criar viagem, entrar com código, convidar e a inicialização. |
| `assets/icon.svg` (+ PNGs) e `manifest.webmanifest` | Ícone do app e instalação na tela inicial do celular. |
| `api/config.js` | Função do Vercel que entrega a URL e a chave pública do Supabase e diz se a leitura pelo Claude e o login com Google estão ligados. |
| `api/ler.js` | Função do Vercel que manda a foto/texto para o Claude (`claude-haiku-5-5`, o modelo mais barato) e devolve JSON. Só atende quem está logado e participa da viagem. A chave da Anthropic fica só no servidor. |
| `supabase/schema.sql` | Tabelas, funções e bucket de fotos no Supabase. |
| `supabase/emails/` | Modelos dos e-mails do Supabase em português. |
| `termos.html`, `privacidade.html` | Termos de uso e política de privacidade. O e-mail de contato aparece nas duas páginas. |

Contas e sessões ficam no **Supabase Auth**. Os dados de cada viagem só são lidos e gravados por funções do banco que conferem se quem chama participa da viagem. As mudanças chegam para quem está com a viagem aberta pelo Supabase Realtime.

## Publicar (passo a passo)

### 1. Supabase (banco, contas e fotos)

1. Crie uma conta e um projeto em [supabase.com](https://supabase.com) (o plano gratuito basta).
2. No projeto, abra **SQL Editor → New query**, cole todo o conteúdo de `supabase/schema.sql` e clique em **Run**. Pode rodar de novo quando o arquivo mudar: os dados ficam.
3. Em **Authentication → URL Configuration**, coloque em **Site URL** o endereço do app no Vercel (ex.: `https://rachou.vercel.app`) e adicione o mesmo endereço em **Redirect URLs**. É para lá que os links de confirmação de e-mail e de "esqueci minha senha" levam.
4. Em **Authentication → Providers → Email**, deixe **Email** ligado. Com **Confirm email** ligado (o padrão), a pessoa confirma o e-mail antes do primeiro acesso; desligado, entra direto depois de criar a conta.
5. (Opcional) Login com Google: em **Authentication → Providers → Google**, ligue e cole o Client ID e o Secret criados no Google Cloud. Depois cadastre `LOGIN_GOOGLE=1` no Vercel (passo 4) para o botão aparecer.
6. Em **Project Settings → API Keys**, anote a **Project URL** e a chave **publishable**. Se usar outro projeto, troque `SUPABASE_URL` e `SUPABASE_KEY` no topo de `assets/app.js` e em `api/_supabase.js` (ou cadastre as variáveis no Vercel).

> **Vindo da v1 (chave de dono)?** O `schema.sql` remove as funções antigas `rachou_*` e cria tabelas novas (`rc_viagens`, `rc_membros`, `rc_dados`). As tabelas da v1 continuam no banco, intocadas, mas o app não as usa mais: as viagens antigas não aparecem na conta de ninguém.

### 1b. E-mails (confirmação de conta e senha)

O Supabase manda os e-mails de confirmação de cadastro e de "esqueci minha senha". Duas coisas para eles funcionarem de verdade:

1. **Envio próprio (SMTP), obrigatório para a turma receber.** O envio que vem pronto no Supabase só entrega para os e-mails da equipe do projeto e manda poucos por hora. Crie uma conta grátis num serviço de envio (ex.: [Resend](https://resend.com) ou [Brevo](https://www.brevo.com)), e em **Authentication → Emails → SMTP Settings** ligue **Enable custom SMTP** e preencha com os dados que o serviço der. Em **Sender name**, use `Rachou`.
2. **Modelos em português.** Em **Authentication → Emails → Templates**, para cada modelo, troque o assunto e cole o HTML do arquivo correspondente de `supabase/emails/`:

| Modelo no Supabase | Assunto | Arquivo |
|---|---|---|
| Confirm signup | Confirme seu e-mail no Rachou | `confirmar-cadastro.html` |
| Reset Password | Crie uma senha nova no Rachou | `recuperar-senha.html` |
| Change Email Address | Confirme seu novo e-mail no Rachou | `trocar-email.html` |
| Magic Link | Seu link para entrar no Rachou | `link-de-acesso.html` |

Os modelos usam a **Site URL** (passo 1.3) para mostrar o ícone e os links de termos e privacidade: ela precisa ser o endereço do app no Vercel.

### 2. Chave do Claude (opcional)

Pule este passo para usar o app sem leitura automática.

1. Em [console.anthropic.com](https://console.anthropic.com), crie uma chave em **API Keys**.
2. Coloque crédito na conta (Billing). Uma leitura de cupom custa uma fração de centavo de dólar (US$ 5 dão para alguns milhares). Em **Settings → Limits** dá para pôr um teto de gasto por mês.

### 3. GitHub

1. Em [github.com/new](https://github.com/new), crie o repositório **rachou** como **Private**, sem README.
2. Na página do repositório vazio, clique em **uploading an existing file** e arraste todos os arquivos e pastas deste projeto (`index.html`, `manifest.webmanifest`, `assets/`, `api/`, `supabase/`, `package.json`, `README.md`, `.gitignore`, `.env.example`).
3. Mensagem do commit: `primeira versão`. Clique em **Commit changes**.

### 4. Vercel

1. Em [vercel.com/new](https://vercel.com/new), importe o repositório **rachou** do GitHub.
2. Framework Preset: **Other**. Não precisa mudar Build nem Output.
3. **Root Directory** tem que ser a pasta onde está o `index.html` (normalmente a raiz do repositório). Se o site abrir com 404, é quase sempre isso: os arquivos foram enviados dentro de uma subpasta.
4. Variáveis de ambiente (todas opcionais):
   - `ANTHROPIC_API_KEY`: liga a leitura de cupom e reserva pelo Claude. Sem ela, os itens são digitados à mão.
   - `LOGIN_GOOGLE`: `1` mostra o botão "Continuar com Google" (depois de ligar o provedor no Supabase).
   - `SUPABASE_URL` e `SUPABASE_ANON_KEY`: só se quiser trocar o projeto do Supabase.
5. Clique em **Deploy**. Abra o link gerado, crie sua conta e a primeira viagem.

Se mudar uma variável depois, faça **Redeploy** no Vercel para ela valer.

## Rodar no computador (opcional)

Com Node 20+ e a [CLI do Vercel](https://vercel.com/docs/cli):

```bash
npm install
vercel dev
```

Crie um arquivo `.env` com as variáveis (veja `.env.example`). Ele já está no `.gitignore`.

## Testes automatizados

```bash
npm install
npm test
```

Os testes pedem Node 22.22+ ou 24.15+. Depois do `npm install`, não precisam de internet nem de chaves: o Supabase e o Claude são simulados, e nada toca no banco real. Ficam em `tests/`: `calculo` (divisão e acertos), `telas` (uso do app), `api` (funções do Vercel) e `banco` (`schema.sql` num Postgres em memória).

Testes marcados com `todo: "FALHA: ..."` descrevem falhas conhecidas ainda sem correção: aparecem no relatório, mas não reprovam. Ao corrigir uma, tire a marca `todo` do teste.

## Quem pode usar

- **Qualquer pessoa cria uma conta** e quantas viagens quiser (limite de 30 por dia, contra abuso). Quem cria a viagem entra nela com o próprio nome.
- **Para chamar a turma**, toque em **Convidar** dentro da viagem: aparece um **código** de 10 caracteres (ex.: `K7M2P-QX9RT`) e um link que já preenche o código. Qualquer pessoa da viagem pode convidar.
- **Quem recebe o convite** cria a conta (ou entra), e a viagem aparece em **Minhas viagens**. No primeiro acesso, a pessoa escolhe qual nome da lista é ela; cada nome fica ligado a uma conta só.
- **Dentro da viagem**, todos lançam despesas, pagamentos e itens do mercado, organizam pessoas, casais, grupos e hospedagem, e cada um personaliza o próprio perfil (foto, apelido, cor, chave Pix, observações).
- **Quem criou a viagem** pode **gerar um novo código** (o antigo para de funcionar; quem já entrou continua) e **excluir a viagem** para todos. Os outros podem **sair da viagem**. Se quem criou sair, a conta mais antiga da viagem passa a ter esses poderes.
- **Tentativas em massa:** 20 códigos errados em 15 minutos travam a entrada por código daquela conta por 15 minutos.

## Termos e privacidade

`termos.html` e `privacidade.html` são um ponto de partida escrito para o Rachou (LGPD, Marco Civil, Código de Defesa do Consumidor), não uma consultoria jurídica. Se o app crescer ou passar a cobrar, vale uma revisão com um advogado.

## Limites

- Chaves Pix e fotos ficam visíveis para quem participa da viagem. As fotos ficam num bucket público: quem tiver o link de uma foto consegue abri-la.
- Excluir uma viagem apaga os dados do banco, mas não as fotos já enviadas ao Storage.
- A função `/api/ler` só lê para quem participa da viagem, mas não tem limite por pessoa. Acompanhe o uso em console.anthropic.com e defina um limite de gasto lá.
