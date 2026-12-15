# SGE - Estante Inteligente (MVP)

Sistema de endereçamento de estoque com LEDs. O operador lê o código de barras do produto. O app calcula a melhor posição na estante (curva ABC + orientação + best-fit) e acende o lugar certo numa fita WS2812B controlada por um ESP32 via MQTT.

- **Stack:** Next.js 15 (App Router), React 19, TypeScript strict, Tailwind CSS, mqtt.js (WebSocket seguro), BarcodeDetector + @zxing/browser, jsbarcode, Vitest.
- **Sem backend:** o estado da estante fica em React state + `localStorage` (chave `sge-estante1-v1`).

## Estrutura

```
.
├── app/
│   ├── layout.tsx            # navegação + metadados
│   ├── globals.css
│   ├── page.tsx              # fluxo principal: escanear → sugerir → confirmar
│   ├── etiquetas/page.tsx    # códigos de barras para imprimir
│   └── calibracao/page.tsx   # testes da fita (prateleiras, pontas, tudo, apagar)
├── components/
│   ├── Scanner.tsx           # câmera + BarcodeDetector / ZXing
│   ├── ShelfView.tsx         # desenho das 3 prateleiras × 14 LEDs
│   └── MqttStatus.tsx        # indicador conectando / online / ESP32 online / offline
├── hooks/
│   ├── useMqtt.ts            # conexão única, reconexão, cleanup
│   └── useShelf.ts           # ocupação + localStorage + alocação pendente
├── lib/
│   ├── config.ts             # SHELVES (CALIBRAR NO FÍSICO), CM_PER_LED, GAP_LEDS, cores, prioridades
│   ├── types.ts
│   ├── ledMap.ts             # ledsNeeded, positionToLed, segmentos
│   ├── allocation.ts         # orientação, best-fit, allocate()
│   ├── abc.ts                # curva de Pareto
│   ├── frame.ts              # monta o quadro completo do MQTT
│   ├── mqttClient.ts         # wrapper do mqtt.js
│   └── __tests__/            # Vitest
├── data/catalog.ts           # 12 produtos fictícios (EAN-13 válidos)
├── types/barcode-detector.d.ts
├── .env.example
└── package.json, tsconfig.json, next.config.mjs, tailwind.config.ts, postcss.config.mjs, vitest.config.ts
```

## Rodar localmente

Pré-requisito: Node.js 20 ou mais recente.

```bash
npm install
cp .env.example .env.local      # no Windows: copy .env.example .env.local
# edite NEXT_PUBLIC_SGE_TOPIC_PREFIX com um prefixo único seu, ex.: sge-joao-7f3a
npm run dev                     # http://localhost:3000
npm test                        # testes unitários (Vitest)
npm run typecheck               # checagem de tipos
```

> **Câmera:** navegadores só liberam a câmera em **HTTPS** ou em `localhost`. Se você abrir `http://192.168.x.x:3000` no celular, a câmera não abre. Para testar no celular, use o deploy da Vercel ou um túnel HTTPS (por ex. `npx localtunnel --port 3000`). O campo de digitação manual funciona em qualquer cenário.

## Deploy na Vercel

1. Suba o projeto para um repositório no GitHub.
2. Em <https://vercel.com/new>, importe o repositório. O framework (Next.js) é detectado sozinho.
3. Em **Settings → Environment Variables**, cadastre:
   - `NEXT_PUBLIC_SGE_TOPIC_PREFIX` = o seu prefixo (o mesmo do ESP32)
   - `NEXT_PUBLIC_MQTT_URL` = `wss://broker.emqx.io:8084/mqtt` (opcional, é o padrão)
4. Faça o deploy. Variáveis `NEXT_PUBLIC_*` são embutidas **no build**: se você alterar alguma, faça **Redeploy**.
5. Abra a URL `https://…vercel.app` no celular. O HTTPS já vem pronto, e a câmera traseira é pedida ao tocar em **Escanear**.

Também funciona pela CLI: `npx vercel` e depois `npx vercel --prod`.

## Apontar o ESP32 para o mesmo tópico

O firmware já existe. Basta configurar os mesmos valores do app:

| Item | Valor |
|---|---|
| Broker | `broker.emqx.io` (público, EMQX) |
| Porta | `1883` (TCP; o navegador usa `wss://broker.emqx.io:8084/mqtt`) |
| Assinar (comando) | `<PREFIXO>/estante1/cmd` |
| Publicar (status) | `<PREFIXO>/estante1/status` → `online`, `ok`, `json_invalido` |

Com o prefixo `sge-joao-7f3a`, o ESP32 assina `sge-joao-7f3a/estante1/cmd` e publica em `sge-joao-7f3a/estante1/status`.

O ESP32 precisa de um `clientId` diferente do app (o app gera `sge-web-xxxxxxxx` aleatório).

> **Se o app ficar em "Conectando…":** algumas redes (corporativas, de escola) bloqueiam a porta 8084. A alternativa é o broker público da Eclipse, que aceita WebSocket na porta 443:
> - Navegador: `NEXT_PUBLIC_MQTT_URL=wss://mqtt.eclipseprojects.io:443/mqtt`
> - ESP32: `mqtt.eclipseprojects.io`, porta `1883`
>
> Basta mudar `NEXT_PUBLIC_MQTT_URL` (no `.env.local` ou na Vercel, com **Redeploy**) e o host no firmware. O app e o ESP32 precisam estar no **mesmo** broker. O erro de conexão aparece embaixo do indicador de status.

Para testar sem a estante, use qualquer cliente MQTT, por exemplo o [MQTTX Web](https://mqttx.app/web-client) conectado a `wss://broker.emqx.io:8084/mqtt`:
- Assine `<PREFIXO>/estante1/cmd` para ver os JSONs que o app envia.
- Publique `online` em `<PREFIXO>/estante1/status` para simular o ESP32. O indicador muda para "ESP32 online" e o app reenvia o quadro atual.

### Payloads enviados

```json
{"action":"show","segments":[{"from":7,"to":10,"color":"#000040"},{"from":32,"to":35,"color":"#00ff00"}]}
{"action":"clear"}
```

Cada `show` substitui a fita inteira, por isso o app sempre envia o quadro completo: ocupados (`#000040`), destino (`#00ff00`) e erro (`#ff0000`). O quadro é reenviado nestes casos:
- quando o estado muda;
- quando o navegador reconecta ao broker;
- quando o ESP32 publica `online` (por exemplo, depois de reiniciar).

Nenhum LED fora das faixas úteis (7–20, 27–40, 46–59) é enviado.

## Calibração (faça antes da apresentação)

1. Abra `/calibracao` e espere o indicador ficar **Online**.
2. Toque em **Pontas** de cada prateleira. O LED **verde** é a posição 0 e precisa estar na **esquerda** (lado da saída). O vermelho é a última posição.
3. Se o verde aparecer na direita, inverta `reversed` daquela prateleira em `lib/config.ts` (linhas marcadas com `CALIBRAR NO FÍSICO`) e faça o deploy de novo.
4. Use **Inteira** para conferir se as faixas 7–20 / 27–40 / 46–59 batem com cada prateleira.

## Regras implementadas

- **LEDs por produto:** `ceil(comprimento / CM_PER_LED)`, com `CM_PER_LED = 23/14 ≈ 1,64 cm`.
- **Folga:** `GAP_LEDS = 1` LED livre entre produtos vizinhos. Não há folga nas extremidades da prateleira.
- **Orientação:** testa as 6 rotações e aceita só as que têm altura ≤ 5 cm e profundidade ≤ 4 cm. Entre essas, escolhe a de menor comprimento ao longo da prateleira. Se nenhuma servir, mostra "não cabe fisicamente".
- **Curva ABC (Pareto):** ordena por giro mensal e usa o acumulado *antes* do item: abaixo de 80% é A, abaixo de 95% é B, o resto é C. No catálogo isso dá 4 itens A, 3 B e 5 C.
- **Prioridade de prateleiras:** A → 2, 1, 3; B → 1, 3, 2; C → 3, 1, 2. Classes A e B ficam encostadas à esquerda (saída); classe C, à direita.
- **Best-fit:** dentro da prateleira, escolhe o trecho livre de menor sobra. Em caso de empate, fica o mais próximo do lado preferido da classe.
- **Retorno:** `{ shelfId, startPos, endPos, ledFrom, ledTo }`, com `ledFrom ≤ ledTo`. A conversão é feita por `positionToLed`, que respeita `reversed`.

Todos os parâmetros ficam em `lib/config.ts`.

## Roteiro de demonstração

1. Imprima `/etiquetas`.
2. Escaneie a **Pilha AA** (classe A). Ela acende em verde na prateleira 2, à esquerda. Toque em **Confirmar** e o trecho fica azul.
3. Escaneie a **Trena** (classe C). Ela vai para a prateleira 3, encostada à direita.
4. Escaneie a **Pilha AA** de novo. É outra unidade, então vai para outra posição, com 1 LED de folga.
5. Escaneie a **Extensão Elétrica**. Aparece "não cabe fisicamente" e as posições livres acendem em vermelho.
6. Toque em **Resetar estante** para recomeçar.
