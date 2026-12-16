# Arquitetura

Este documento é o **contrato da fundação** (Fase 1) que as frentes A–F usam a partir da Fase 2. Ele segue o plano
aprovado na Fase 0, com uma mudança decidida depois: **identificadores de código em inglês** (decisão D3);
comentários, documentação e textos da interface em português do Brasil.

## Três ideias centrais

1. **A física não sabe que existe 3D.** Ciência vive em `src/physics/`, em funções puras testáveis, sem React nem three.js.
2. **O estado guarda só o essencial; o resto é derivado.** A cena guarda átomos (Z, N, elétrons, excitação, posição) e
   ligações. Nome, isótopo, carga, estabilidade etc. são calculados em `scene/derived.ts` e nunca salvos.
3. **Toda intervenção é uma ação registrada.** Ações alimentam desfazer/refazer, linha do tempo e arquivo salvo.

## Módulos e regra de dependência

| Pasta | Papel | Pode importar |
|---|---|---|
| `src/data/` | JSON gerados, esquemas (contrato), validação, acesso tipado | nada do app |
| `src/physics/` | funções puras: unidades, ψ hidrogenoide, amostragem, identidade, formatação | `data` |
| `src/scene/` | tipos da cena, ações, redutor, derivados, frases, selos de natureza | `physics`, `data` |
| `src/state/` | stores Zustand e histórico | `scene`, `physics`, `data` |
| `src/workers/` | Web Workers (amostragem de nuvens) | `physics` |
| `src/render/` | React Three Fiber | `state`, `scene`, `physics`, `data`, `workers` |
| `src/ui/` | React DOM | `state`, `scene`, `physics`, `data` |

`render` e `ui` não se importam: conversam pelos stores. A regra é verificada pelo ESLint (`eslint.config.js`).
Equivalência com os nomes do plano da Fase 0: `nucleo-fisico` → `physics`, `cena` → `scene`, `estado` → `state`,
`dados` → `data`, `trabalhadores` → `workers`, `interface` → `ui`, `conteudo` → `content`, `persistencia` →
`persistence` (Fase 4).

## Modelo da cena (`src/scene/types.ts`)

```ts
interface Scene { atoms: Atom[]; bonds: Bond[]; focusedAtomId: AtomId | null }
interface Atom {
  id: AtomId; position: Vec3 /* a₀ */; orientation: Quat;
  protons: number; neutrons: number; electrons: number; excitation: Excitation | null;
}
type Action =
  | { type: 'add-particle' | 'remove-particle'; atomId; particle: 'proton' | 'neutron' | 'electron' }
  | { type: 'load-element'; atomId; Z; N }
  | { type: 'excite-electron'; atomId; excitation } | { type: 'relax-electron'; atomId; emittedPhoton }
  | { type: 'decay'; atomId; mode: 'alpha' | 'beta-minus' | 'beta-plus' | 'electron-capture' };
```

- A cena é uma **lista** de átomos + ligações desde já (preparação para moléculas). A v1 usa um átomo, `atom-1`.
- `reduce(scene, action)` é puro; ação impossível devolve a **mesma referência** e não entra no histórico.
- Unidades internas: distância em a₀, energia em eV, tempo em s, massa em u. Conversões só na exibição.

## Derivados (`src/scene/derived.ts`, `src/physics/identity.ts`)

`atomIdentity(atom)` → `{ case, element, Z, N, massNumber, charge, label, nuclideNotation, nuclideStatus,
nuclideStatusSource, warnings }`, memorizado por (Z, N, elétrons). Casos: `atom`, `ion`, `bare-nucleus`,
`free-neutrons`, `free-electrons`, `empty`. Status nuclear: `stable`, `radioactive`, `not-observed` (só com cobertura
completa nos dados), `unavailable`, `not-applicable`.

`orbitalsToRender(atom)` decide o que desenhar. Fase 1: só o 1s de átomos/íons com um elétron (exato).

## Estado (`src/state/`)

| Store | Conteúdo | Desfazer? | Salvo? |
|---|---|---|---|
| `useSceneStore` | `history` + `scene` atual | sim | sim (Fase 4) |
| `useViewStore` | modos (didático/real, quântico/Bohr), semente da nuvem, nº de pontos, rotação automática, câmera | não (D5) | sim (Fase 4) |
| `useUiStore` | modais, fps, medições de tela | não | nunca |

Histórico (`state/history.ts`, decisão D4): `{ initialScene, entries, snapshots, cursor }`. Desfazer/refazer movem o
cursor; ação nova depois de desfazer descarta o futuro; `replay()` reaplica as ações para testar consistência.
`createSceneState()` / `createViewState()` produzem sempre o mesmo estado: base do “novo experimento sem resíduo”.

## Fluxo

```
usuário → dispatch(Action) → reduce() → History → scene
scene → derived (physics + data) → ui (cabeçalho, legenda)
scene + view → render → precisa de nuvem? → workers/cloudClient (cache por Z,n,l,m,pontos,semente) → Float32Array
```

Animações não são estado: vivem só em `render`. A nuvem usa gerador com semente (`physics/random.ts`), então restaurar
reproduz os mesmos pontos.

## Renderização

- Câmera: `TrackballControls` (drei) + `render/FreeCamera.tsx`: recentralizar, vistas rápidas, rotação automática,
  transições suaves (`render/cameraMath.ts`, testado) e planos de recorte proporcionais à distância.
- Núcleo: esferas por núcleon com raio = raio de carga do próton (CODATA), ampliado 5.000× no modo didático.
- Nuvem: `THREE.Points` com shader próprio e brilho aditivo; a densidade dos pontos é o dado físico.
- Cores e tamanhos: `render/visualConventions.ts` (convenção visual, rotulada na legenda).

## Honestidade na interface

Selos (`scene/nature.ts`): `measured`, `exact`, `approximation`, `convention`, `historical`. Todo valor do cabeçalho
tem tooltip com a fonte. A página “Fontes e limitações” é gerada dos cabeçalhos dos JSON (`data.allSources()`).

## Dados

Ver [DATA.md](DATA.md).

## Onde cada frente continua (Fase 2 em diante)

| Frente | Ponto de partida |
|---|---|
| A. Física | `physics/identity.ts` (nomes de ânions, avisos), novo `physics/configuration.ts`, `physics/nuclear.ts`, `physics/spectrum.ts` |
| B. Orbitais | `physics/orbitalSampling.ts` (amostrar \|Y_lm\|² para l > 0), `physics/slater.ts`, `render/OrbitalCloud.tsx` |
| C. 3D e UI | `ui/` (barra de intervenção, tabela periódica), `render/` (escala real, quarks, Bohr) |
| D. Experimentos | `state/history.ts` já pronto; novo `src/persistence/` (Dexie, formato versionado, migrações) |
| E. Dados | `scripts/data/sources/` (CIAAW, NIST, PDG; refinar PubChem), `src/data/schema.ts` |
| F. Qualidade | `tests/`, CI em `.github/workflows/ci.yml`, Playwright, guia de estudo |
