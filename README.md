# Laboratório Atômico

Simulador 3D interativo para explorar como os átomos são formados e como funcionam. Roda 100% no navegador, sem servidor.
Educativo e **honesto**: cada coisa na tela diz se é dado medido, cálculo exato, aproximação, convenção visual ou modelo histórico.

> **Estado atual: Fase 1 (fundação + MVP do hidrogênio).** Átomo de hidrogênio em 3D com a nuvem real do orbital 1s,
> núcleo, câmera livre, cabeçalho com identidade e fontes, indicador de escala e página “Fontes e limitações”.
> O plano completo está em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Instalação no macOS

1. Instale o Node.js 20.19 ou mais novo (recomendado: 22 LTS). Com [Homebrew](https://brew.sh): `brew install node`.
2. Clone e rode:

```bash
git clone https://github.com/guilhermemsantana/laboratorio-atomico.git
cd laboratorio-atomico
npm install && npm run dev
```

3. Abra <http://localhost:5173> no Safari ou no Chrome.

A porta é fixa (`strictPort`): se a 5173 estiver ocupada, o comando falha em vez de trocar de porta, porque cada porta é
uma “origem” diferente para o navegador e os experimentos salvos (Fase 4) ficariam separados.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento em <http://localhost:5173> |
| `npm run build` | Valida os dados, checa tipos e gera o site estático em `dist/` |
| `npm run preview` | Serve o `dist/` em <http://localhost:4173> |
| `npm test` | Testes automatizados (Vitest) |
| `npm run test:e2e` | Testes de interface (Playwright) no Chromium e no WebKit (motor do Safari). Na primeira vez: `npx playwright install chromium webkit` |
| `npm run lint` / `npm run typecheck` | ESLint (inclui a regra de dependência entre módulos) / TypeScript |
| `npm run check` | Tudo acima, como no CI |
| `npm run data:fetch` | Baixa as fontes científicas (precisa de internet) |
| `npm run data:build` | Converte as fontes para `src/data/*.json` |
| `npm run data:validate` | Valida os dados embarcados |

## Como usar (Fase 1)

| Ação | Mouse / trackpad | Teclado |
|---|---|---|
| Girar em qualquer direção (sem travar nos polos) | arrastar | segurar `A` + arrastar |
| Zoom | rolar / pinçar | segurar `S` + arrastar |
| Mover (pan) | botão direito + arrastar | segurar `D` + arrastar |
| Recentralizar | botão ◎ | `R` |
| Vistas frente / topo / lado | botões | `1` / `2` / `3` |
| Rotação automática | botão ⟳ | `G` |
| Esferas de 50%, 90% e 99% de probabilidade | botão ◌ | `L` |
| Eixos x, y, z | botão ⊹ | `E` |
| Contador de fps | botão ⏱ | `F` |
| Fontes e limitações | botão ⓘ | `I` |
| Adicionar próton / nêutron / elétron | botões + da barra de baixo | `P` / `N` / `M` |
| Remover próton / nêutron / elétron | botões − da barra de baixo | `⇧P` / `⇧N` / `⇧M` |
| Tabela periódica (busca por nome, símbolo ou número; `Enter` carrega o primeiro) | botão ▦ Tabela | `T` |
| Desfazer / refazer intervenção | botões ↶ / ↷ | `⌘Z` / `⌘⇧Z` (ou `Ctrl`) |

Passe o mouse sobre qualquer valor do cabeçalho para ver a fonte.

## Estrutura do projeto

```
src/
  physics/   funções puras de física (sem React/three.js): ψ hidrogenoide, amostragem, identidade, unidades
  scene/     modelo da cena (átomos + ligações), ações, redutor, derivados, selos de natureza
  state/     stores Zustand: cena + histórico (desfazer), visão (câmera/modos), interface efêmera
  data/      JSON científicos gerados + esquemas (contrato) + validação + acesso tipado
  workers/   Web Worker que amostra a nuvem fora da thread principal
  render/    componentes React Three Fiber (cena, câmera, núcleo, nuvem, shaders)
  ui/        interface React DOM (cabeçalho, barra da câmera, escala, legenda, fontes)
  content/   textos didáticos
scripts/data/  pipeline de dados (baixar → converter → validar)
tests/         testes Vitest
docs/          arquitetura e dados
```

A regra de dependência entre módulos (por exemplo, `physics` não pode importar `render`) é verificada pelo ESLint.
Detalhes em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Dados científicos

Veja [docs/DATA.md](docs/DATA.md): fontes, licenças, formato dos JSON e como atualizar.
Nenhum valor é inventado: valor ausente aparece como “dado indisponível”.
