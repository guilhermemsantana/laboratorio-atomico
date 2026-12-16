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
| `src/data/elements.json` | 118 elementos com símbolo e nome em pt-BR; propriedades do PubChem (baixadas em 16/12/2026); massa atômica padrão só do H | Frente E (Fase 2/4) |
| `src/data/nuclides.json` | 3386 nuclídeos, Z = 0 a 118 (IAEA LiveChart, baixado em 16/12/2026) | — |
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

**Atenção:** `raw/` não vai para o git. Rodar só `npm run data:build` sem antes rodar `data:fetch` regenera os JSON a
partir da semente e descarta os dados da IAEA e do PubChem já embarcados. Rode sempre os três comandos juntos.

### Por que existe uma semente manual

O ambiente onde a Fase 1 foi construída não tinha acesso de rede às fontes (IAEA, PubChem, CIAAW, NIST, PDG). Para o
MVP do hidrogênio, os poucos valores necessários foram **transcritos à mão** das publicações oficiais e marcados com
`provenance: "manual-transcription"`. A interface mostra esse selo nas fontes. Ao rodar `data:fetch` + `data:build` no
seu Mac, os isótopos passam a vir da IAEA automaticamente.

Em 16/12/2026 o pipeline rodou pela primeira vez com acesso às fontes, e a semente foi conferida contra elas:

| Valor da semente | Conferido em | Resultado |
|---|---|---|
| Massa atômica padrão do H, [1,00784; 1,00811], convencional 1,008 | ciaaw.org/hydrogen.htm | Confere |
| Abundâncias de ¹H [99,972; 99,999] % e ²H [0,001; 0,028] % | ciaaw.org/hydrogen.htm | Confere |
| Massa de ¹H | AME2020 (`mass_1.mas20.txt`) | **Corrigida**: era 1,00782503223 (valor da AME2016); AME2020 dá 1,007825031898 |
| Massa de ²H | AME2020 | **Corrigida**: era 2,01410177812 (AME2016); AME2020 dá 2,014101777844 |
| Massa de ³H, 3,01604928132 | AME2020 | Confere |
| Meia-vida do ³H, 12,32(2) anos, β⁻ 100 % | NUBASE2020 (`nubase_4.mas20.txt`) | Confere |
| Raio de Bohr, raio do próton, constante de Rydberg (valores e incertezas) | physics.nist.gov, CODATA 2022 | Confere |

### Adaptadores (`scripts/data/sources/`)

| Adaptador | Fonte | O que traz | Observações |
|---|---|---|---|
| `iaea.ts` | IAEA LiveChart, API `relnsd` (estados fundamentais) | massas, abundâncias, meias-vidas, modos e frações de decaimento, energia de ligação por núcleon | Executado contra a API ao vivo em 16/12/2026. Limites de meia-vida (`operator_hl` GT, GE, LT) não viram valor exato; estáveis com beta duplo só previsto ficam sem modos; radioativo sem modo listado fica com modos indisponíveis |
| `pubchem.ts` | PubChem Periodic Table | categoria, eletronegatividade, raio, 1ª ionização, afinidade, estados de oxidação, estado físico, fusão/ebulição, densidade, ano da descoberta, configuração | Executado ao vivo em 16/12/2026. Estado físico "Expected to be…" vira dado indisponível; configurações "(predicted)"/"(calculated)" ganham nota de valor teórico. Atribuição campo a campo à fonte original fica para a frente E (decisão D9) |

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
