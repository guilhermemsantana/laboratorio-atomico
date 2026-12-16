# Dados científicos

## Princípios

- **Nada sem fonte.** Todo valor científico é um `Sourced<T>` (`{ value, source, note? }`), e `source` precisa estar
  declarada no cabeçalho do arquivo. O `data:validate` falha se aparecer fonte não declarada (ou declarada e não usada).
- **Ausente é `null`.** A interface mostra “dado indisponível”. Nunca preenchemos lacunas com estimativas.
- **“Não observado” só com cobertura completa.** `nuclides.json` tem `completeCoverageZ`: só para esses Z um isótopo
  ausente é “nunca observado”; para os demais é “dado indisponível”.
- **Unidades no nome do campo** (`atomicMassU`, `halfLifeSeconds`, `meltingPointK`).

O contrato (esquemas Zod) está em [`src/data/schema.ts`](../src/data/schema.ts). Mudou o formato? Incremente
`schemaVersion` e documente aqui.

## Arquivos

| Arquivo | Conteúdo hoje (Fase 1) | Quem completa |
|---|---|---|
| `src/data/elements.json` | 118 elementos com símbolo e nome em pt-BR; massa atômica padrão só do H | Frente E (Fase 2/4) |
| `src/data/nuclides.json` | ¹H, ²H, ³H (massas AME2020, abundâncias CIAAW, meia-vida NUBASE2020) | `data:fetch` + `data:build` (IAEA) |
| `src/data/constants.json` | Raio de Bohr, raio do próton, constante de Rydberg (CODATA 2022) | — |

Todos são **gerados** por `npm run data:build`; não edite à mão. A semente manual fica em `scripts/data/seed/`.

## Pipeline

```bash
npm run data:fetch     # baixa para scripts/data/raw/ (com data e SHA-256 em manifest.json)
npm run data:build     # converte: semente manual + o que houver em raw/
npm run data:validate  # esquemas, fontes, faixas, consistência (também roda no build e no CI)
```

Camadas do `data:build`, da mais fraca para a mais forte: semente manual (sempre) → dados baixados (se existirem em
`raw/`). Sem `raw/`, o resultado é só a semente: funciona offline e no CI.

### Por que existe uma semente manual

O ambiente onde a Fase 1 foi construída não tinha acesso de rede às fontes (IAEA, PubChem, CIAAW, NIST, PDG). Para o
MVP do hidrogênio, os poucos valores necessários foram **transcritos à mão** das publicações oficiais e marcados com
`provenance: "manual-transcription"`. A interface mostra esse selo nas fontes. Ao rodar `data:fetch` + `data:build` no
seu Mac, os isótopos passam a vir da IAEA automaticamente.

### Adaptadores (`scripts/data/sources/`)

| Adaptador | Fonte | O que traz | Observações |
|---|---|---|---|
| `iaea.ts` | IAEA LiveChart, API `relnsd` (estados fundamentais) | massas, abundâncias, meias-vidas, modos e frações de decaimento, energia de ligação por núcleon | Testado contra um CSV com o formato real das colunas; **ainda não executado contra a API ao vivo** |
| `pubchem.ts` | PubChem Periodic Table | categoria, eletronegatividade, raio, 1ª ionização, afinidade, estados de oxidação, estado físico, fusão/ebulição, densidade, ano da descoberta, configuração | Atribuição campo a campo à fonte original fica para a frente E (decisão D9). Ainda não executado ao vivo |

Pendências para a frente E: massas atômicas padrão dos 118 elementos (CIAAW), grupo/período/bloco, energias de
ionização sucessivas e linhas espectrais (NIST, decisão D10), partículas (PDG).

## Licenças e créditos

| Fonte | Licença / termos | Crédito exigido |
|---|---|---|
| CIAAW/IUPAC | Uso educativo livre com referência; uso comercial requer contato | Referência completa, ©, nome e ano |
| IAEA LiveChart (NUBASE2020, AME2020, ENSDF) | Uso livre com crédito, sem sugerir endosso | Crédito à IAEA e citações |
| NUBASE2020 / AME2020 (artigos) | CC BY 3.0 | Citação |
| CODATA 2022 (NIST) | Valores recomendados publicados | Citação |
| PubChem | Dados agregados; cada valor mantém os termos da fonte original | Ver D9 |

A página “Fontes e limitações” do app é gerada a partir dos cabeçalhos dos JSON, então nunca fica desatualizada.
