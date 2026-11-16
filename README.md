# Rachou

Racha as contas da viagem com a turma, sem fazer conta na fila do caixa.

- **Cupom fiscal lido pelo Claude:** tire a foto, o app lista os itens e você marca quem consumiu cada um.
- **Divisão igual** por pessoa ou por casal (ex.: Airbnb por quarto).
- **Quem deve a quem**, compra por compra, com as compensações entre duas pessoas; ou o modo "Menos Pix".
- **Chave Pix** de cada um, pronta para copiar e colar no banco.
- **Hospedagem** no início: check-in, endereço, código, Wi-Fi, valor por casal. O Claude preenche a partir do e-mail de confirmação ou de um print.
- **Lista de mercado** compartilhada, que vira despesa com um toque.
- **Casais e grupos** (ex.: "Amigos") para marcar participantes rápido.

## Como funciona

| Parte | Onde roda |
|---|---|
| `index.html` | O app inteiro (HTML + CSS + JS, sem build). |
| `api/config.js` | Função do Vercel que entrega a URL e a chave pública do Supabase. |
| `api/ler.js` | Função do Vercel que manda a foto/texto para o Claude (`claude-opus-5-5`) e devolve JSON. A chave da Anthropic fica só no servidor. |
| `supabase/schema.sql` | Tabela, funções e bucket de fotos no Supabase. |

Cada viagem tem um link próprio (`?v=...`) com um código aleatório. **Quem tem o link vê e edita a viagem**: na v1 não há login. As mudanças chegam para quem está com a viagem aberta pelo Supabase Realtime.

## Publicar (passo a passo)

### 1. Supabase (banco e fotos)

1. Crie uma conta e um projeto em [supabase.com](https://supabase.com) (o plano gratuito basta).
2. No projeto, abra **SQL Editor → New query**, cole todo o conteúdo de `supabase/schema.sql` e clique em **Run**. Depois faça o mesmo com `supabase/02_convites.sql` e, por último, com `supabase/03_codigo_e_perfis.sql`.
3. Numa query nova, rode sozinho `select public.rachou_setup_admin();`. O resultado é a **chave de dono**: guarde num gerenciador de senhas. No app, toque em **Sou o organizador** e cole a chave. Rodar de novo troca a chave e invalida a antiga.
4. Em **Project Settings → API Keys**, anote a **Project URL** e a chave **publishable**. Se usar outro projeto, troque `SUPABASE_URL` e `SUPABASE_KEY` no topo do script do `index.html`.

### 2. Chave do Claude (opcional)

Pule este passo para usar o app sem leitura automática.

1. Em [console.anthropic.com](https://console.anthropic.com), crie uma chave em **API Keys**.
2. Coloque crédito na conta (Billing). Uma leitura de cupom custa poucos centavos de dólar.

### 3. GitHub

1. Em [github.com/new](https://github.com/new), crie o repositório **rachou** como **Private**, sem README.
2. Na página do repositório vazio, clique em **uploading an existing file** e arraste todos os arquivos e pastas deste projeto (`index.html`, `api/`, `supabase/`, `package.json`, `vercel.json`, `README.md`, `.gitignore`, `.env.example`).
3. Mensagem do commit: `v1`. Clique em **Commit changes**.

### 4. Vercel

1. Em [vercel.com/new](https://vercel.com/new), importe o repositório **rachou** do GitHub.
2. Framework Preset: **Other**. Não precisa mudar Build nem Output.
3. **Root Directory** tem que ser a pasta onde está o `index.html` (normalmente a raiz do repositório). Se o site abrir com 404, é quase sempre isso: os arquivos foram enviados dentro de uma subpasta.
4. Variáveis de ambiente (todas opcionais):
   - `SUPABASE_URL` e `SUPABASE_ANON_KEY`: só se quiser trocar o projeto do Supabase. O endereço e a chave *publishable* do projeto atual já estão no `index.html` (essa chave é pública por natureza).
   - `ANTHROPIC_API_KEY`: liga a leitura de cupom e reserva pelo Claude. Sem ela, os itens são digitados à mão. A função `api/ler.js` também precisa de `SUPABASE_URL` e `SUPABASE_ANON_KEY` para conferir a viagem.
5. Clique em **Deploy**. Abra o link gerado, crie a viagem e toque em **Convidar a turma**.

Se mudar uma variável depois, faça **Redeploy** no Vercel para ela valer.

## Rodar no computador (opcional)

Com Node 20+ e a [CLI do Vercel](https://vercel.com/docs/cli):

```bash
npm install
vercel dev
```

Crie um arquivo `.env` com as três variáveis (veja `.env.example`). Ele já está no `.gitignore`.

## Quem pode usar

- **Só o organizador cria viagens**, na área do organizador (chave de dono). Cada viagem ganha um **código** de 10 caracteres (ex.: `K7M2P-QX9RT`).
- **Para entrar**, a pessoa abre o app e digita o código, ou abre o link que o organizador mandou (`?codigo=...`). Sem código válido, a página fica parada no campo de código.
- **Dentro da viagem**, todos lançam despesas, pagamentos e itens do mercado, e cada um personaliza o próprio perfil (foto, apelido, cor, chave Pix, observações).
- **Pessoas, casais, grupos, nome da viagem e hospedagem** só o organizador muda. O banco recusa se outra pessoa tentar.
- **Trocar código** faz o código antigo parar de funcionar. Quem já entrou continua dentro.
- **Tentativas em massa:** 20 códigos errados em 15 minutos travam a entrada por código por 15 minutos. O mesmo vale para a chave de dono.

## Limites da v1

- Sem login por pessoa: o link da viagem é a chave de acesso. Não compartilhe em público.
- Chaves Pix e fotos ficam visíveis para quem tem o link da viagem.
- A função `/api/ler` só lê para viagens que existem, mas não tem limite por pessoa. Acompanhe o uso em console.anthropic.com e defina um limite de gasto lá.
