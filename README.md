# DuckTone Planner

Planejador de pedalboard da DuckTone Custom Boards (Vitória, ES). O cliente monta o set em escala real, com fotos e medidas de pedais e pedalboards, e fecha com **Solicitar orçamento**. Não há preços em lugar nenhum.

## O que já funciona

- Catálogo com busca por marca e modelo, filtro de marca e de tipo, lista virtual para milhares de itens.
- Fotos reais, carregadas sob demanda.
- Canvas com arraste, giro de 90 graus, duplicar, excluir, ordem de camadas, grade em milímetros ou polegadas.
- Escolha de pedalboard do catálogo ou base sob medida, e item avulso.
- Cadeia de sinal com cabos desenhados e comprimento estimado.
- Desfazer e refazer.
- Gravação automática no navegador (`localStorage`).
- Link compartilhável (`#dt=`), comprimido com lz-string.
- Pedido de orçamento com fonte (Mosky ISO 10, Vitoos DD5-SV2, Vitoos DD12-SV3 ou Outra), nome, e-mail, telefone e observações.
- A Pages Function `POST /api/orcamento` encaminha o JSON e o PNG do layout para um webhook HTTPS ou para e-mail via [Resend](https://resend.com).
- Sem destino configurado, o navegador baixa o PNG e o resumo e abre WhatsApp e e-mail já preenchidos.

## Desenvolvimento

Requisito: Node 20 ou mais novo.

```bash
npm install
npm run dev
```

Abra `http://127.0.0.1:5173`. O catálogo sai de `public/data/catalog.json`. As fotos, por padrão, passam pelo proxy `/catalog`, que no dev aponta para o acervo público. Assim a prévia mostra imagem real sem credencial.

```bash
npm test
npm run lint
npm run build
```

`npm run build` gera `dist/` e também confere os tipos do app e das functions.

## Variáveis

Copie `.env.example`. As que começam com `VITE_` entram no build. As demais ficam só no servidor (Cloudflare Pages, Settings, Variables and secrets).

| Variável | Onde | Para quê |
| --- | --- | --- |
| `VITE_IMAGE_BASE_URL` | build | Raiz pública das fotos (`thumb/` e `img/`). Vazio usa o proxy `/catalog`. |
| `VITE_WHATSAPP_E164` | build | Número do fallback, só dígitos, com DDI. Vazio abre o WhatsApp para a pessoa escolher o contato. |
| `VITE_MAILTO` | build | Destinatário do e-mail de fallback. Vazio abre o cliente sem o campo Para. |
| `ORCAMENTO_WEBHOOK_URL` | Pages | URL `https://` que recebe o JSON do pedido, inclusive o PNG em base64. |
| `RESEND_API_KEY` | Pages | Chave do Resend, se não houver webhook. |
| `ORCAMENTO_EMAIL_FROM` | Pages | Remetente verificado no Resend. |
| `ORCAMENTO_EMAIL_TO` | Pages | Quem recebe o pedido. |
| `IMAGE_UPSTREAM` | Pages | Origem do proxy de fotos. Padrão: `https://pedalplayground.com/catalog`. |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | máquina local | Sincronizar o banco de imagens. |
| `R2_PREFIX` | máquina local | Prefixo opcional dentro do bucket. |

Se o webhook e o e-mail existirem ao mesmo tempo, o webhook ganha. Webhook que não seja `https://` é ignorado.

## Deploy na Cloudflare Pages

O alvo é o plano gratuito: site estático em `dist/` mais `functions/`.

1. `npx wrangler login` com a conta que vai hospedar o site.
2. Crie o projeto Pages `ducktone-planner` no painel, ou deixe o primeiro deploy criar.
3. Em Settings, Build:
   - comando: `npm run build`
   - saída: `dist`
   - Node 20 ou 22
4. Grave as variáveis de servidor (webhook ou Resend). `VITE_*` são variáveis de **build**. Mudou a URL das fotos ou o WhatsApp, rode o build de novo.
5. Deploy manual, na raiz do repo:

```bash
npm run build
npx wrangler pages deploy dist --project-name ducktone-planner
```

O `wrangler.toml` já aponta `pages_build_output_dir` para `dist` e liga logs e traces. A função `functions/api/orcamento.ts` responde em `/api/orcamento` (`GET` diz se o envio está configurado, `POST` recebe o pedido). A função `functions/catalog/[[path]].ts` só libera `thumb/` e `img/`, para o canvas e o PNG funcionarem antes do R2.

Não há preview público neste repositório ainda: publicar exige a conta Cloudflare do dono.

## Banco de imagens no R2

O catálogo em `public/data/catalog.json` veio do acervo público do Pedal Playground (mais recente que o snapshot antigo de 8.221 pedais). As fotos finais devem morar num bucket R2, para não depender do servidor de origem.

1. Crie um bucket, por exemplo `ducktone-planner`.
2. Ative acesso público (domínio `r2.dev` ou domínio próprio).
3. CORS do bucket: método `GET` e `HEAD`, origem do site (ou `*` enquanto testa). Sem isso o PNG do orçamento sai sem as fotos.
4. Na máquina local:

```bash
export R2_ACCOUNT_ID=...
export R2_ACCESS_KEY_ID=...
export R2_SECRET_ACCESS_KEY=...
export R2_BUCKET=ducktone-planner
npm run images:sync-r2
```

Útil antes de gastar escrita: `npm run images:sync-r2 -- --dry-run` e `--limit=20`. Para só baixar, sem R2: `npm run images:sync-r2 -- --download-dir=image-bank` (a pasta fica de fora do git).

5. Defina `VITE_IMAGE_BASE_URL` com a raiz pública, sem barra no final, e rode o build de novo. As chaves no bucket são `thumb/...webp` e `img/...webp`.

Para atualizar a lista de pedais:

```bash
npm run catalog:fetch
```

## Pedido de orçamento

O `POST /api/orcamento` recebe JSON com nome, e-mail, telefone, fonte, pedalboard, pedais, cadeia (com cabo estimado em cm) e `imagePng` (PNG em base64). O texto do e-mail é montado no servidor a partir desses campos.

Sem webhook nem Resend, a resposta é `{ "ok": false, "mode": "unconfigured", "fallback": true }`. O cliente baixa `ducktone-layout.png` e `ducktone-resumo.txt` e abre WhatsApp e mailto. Automação de WhatsApp Business fica de fora desta versão.

## Crédito do acervo

Medidas e fotos dos pedais e pedalboards vêm do catálogo público do Pedal Playground, por decisão do dono, para uso com os clientes da DuckTone. A interface é da DuckTone, não a do Pedal Playground.

## Ainda de fora

- Conta de usuário e galeria na nuvem. O layout vive no navegador e no link.
- Seleção de vários pedais ao mesmo tempo.
- Cabo contornando os pedais. A medida é a linha entre os jacks, com 15% de folga.
- Tipo de efeito em boa parte do catálogo de origem (o filtro só alcança quem tem tipo).
- Preços, de propósito.
- Preview publicado. Falta a conta Cloudflare para o `wrangler pages deploy`.
