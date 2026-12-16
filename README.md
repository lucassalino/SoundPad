# SoundPad

Soundboard / controlador de trilhas organizado por **Eventos**, para uso ao vivo.
PWA (React + TypeScript + Web Audio API) com todos os dados gravados localmente no dispositivo (IndexedDB), sem servidor.

## Como correr

```bash
npm install
npm run dev
```

```bash
npm test
```

## Publicar e instalar

```bash
npm run build
```

A pasta `dist/` é um site estático. Para instalar no telemóvel tem de ser servida por **HTTPS**.

**GitHub Pages (configurado):** o workflow `.github/workflows/deploy.yml` testa, compila e publica a cada push em `main` (ou no ramo de desenvolvimento). Endereço: <https://lucassalino.github.io/SoundPad/>.
Ativação (uma vez): *Settings → Pages → Build and deployment → Source: **GitHub Actions***.

- **Android / computador (Chrome, Edge):** abrir o site → folha de Eventos → **Instalar**.
- **iPhone / iPad (Safari):** Partilhar → **Adicionar ao ecrã principal**. No iOS isto é importante: só assim os áudios ficam guardados de forma permanente.

Depois de instalada, a app abre e toca sem internet. Quando há uma nova versão aparece um aviso **Atualizar** — a app nunca recarrega sozinha, para não cortar o som durante um evento.

## Estrutura

- `src/model/` — tipos (Evento, Pad, definições) e utilitários (formatação de tempo, limpeza de nomes, paleta).
- `src/db/` — base de dados local (Dexie/IndexedDB) e operações sobre eventos, pads e ficheiros.
- `src/audio/engine.ts` — motor de áudio: reprodução, pausa com fade, stop com micro-fade, seek, loop, volume.
- `src/audio/bufferCache.ts` — cache LRU de áudio descodificado com limite de memória.
- `src/import/` — importação em lote: filtro de formatos, ordem natural, escolha de cor, duração exata, cópia para armazenamento interno.
- `src/state/store.ts` — estado central da app (Zustand).
- `src/ui/` — componentes da interface (cabeçalho, eventos, grelha, pads, transporte).
- `src/audio/padController.ts` — máquina de estados dos toques (toque, toque duplo, modo exclusivo/polifónico).

## Estado

- [x] Fase 1 — base, armazenamento local e motor de áudio (interface de teste provisória)
- [x] Fase 2 — importação em lote (ordem natural, cores distintas, verificação de espaço, progresso com cancelar, resumo de erros, arrastar e largar)
- [x] Fase 3 — interface final (cabeçalho com eventos e Modo Palco, grelha 3–6 colunas, estados visuais, rodapé de transporte com scrubber e definições)
- [x] Fase 4 — offline (Service Worker), instalação como app, ecrã sempre ligado, Modo Edição (editar nome/cor/volume/loop, apagar, reordenar)
