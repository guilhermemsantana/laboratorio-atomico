# Dados científicos

## Princípios

- **Nada sem fonte.** Todo valor científico é um `Sourced<T>` (`{ value, source, note? }`), e `source` precisa estar
  declarada no cabeçalho do arquivo. O `data:validate` falha se aparecer fonte não declarada (ou declarada e não usada).
- **Ausente é `null`.** A interface mostra “dado indisponível”. Nunca preenchemos lacunas com estimativas.
- **“Não observado” só com cobertura completa.** `nuclides.json` tem `completeCoverageZ`: só para esses Z um isótopo
  ausente é “nunca observado”; para os demais é “dado indisponível”.
- **Unidades no nome do campo** (`atomicMassU`, `halfLifeSeconds`, `meltingPointK`).
- **Previsto é marcado.** Valor teórico (previsto ou calculado) leva `predicted: true` no `Sourced`, e a interface mostra
  o selo "previsto".

O contrato (esquemas Zod) está em [`src/data/schema.ts`](../src/data/schema.ts). Mudou o formato? Incremente
`schemaVersion` e documente aqui.

## Arquivos

| Arquivo | Conteúdo hoje (Fase 2) | Quem completa |
|---|---|---|
| `src/data/elements.json` | 118 elementos: nome em pt-BR; massa atômica padrão do CIAAW (84 elementos têm; os outros não têm massa padrão); grupo, período e bloco; configuração do NIST (Z = 1–108) ou do PubChem (109–118, prevista); propriedades do PubChem atribuídas à fonte original | Frente E (energias de ionização sucessivas e linhas espectrais na Fase 5) |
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

| `ciaaw.ts` | CIAAW, tabelas completa e abreviada das massas atômicas padrão | intervalo ou valor com incerteza; valor abreviado ± incerteza | Tabela de 2024 (relatório de 2021 com as revisões de Gd, Lu e Zr). `conventional` é o valor abreviado. "—" vira `null` |
| `nist-asd.ts` | NIST ASD, formulário de energias de ionização (CSV) | configuração do estado fundamental dos neutros (Z = 1–108) e dos cátions +1 (`cationGroundStateConfiguration`, Z = 2–108; D11) | Contagem explícita ("4s" vira "4s1"). Md (101) e Lr em diante ficam com `predicted: true`: não há espectroscopia que confirme a configuração (classificação nossa, revisável) |
| `periodic-layout.ts` | Regra a partir de Z, no formato da tabela da IUPAC de 4/5/2022 | grupo, período, bloco | `provenance: "derived"`. La–Lu e Ac–Lr sem grupo (a IUPAC os mostra em série separada); La–Yb e Ac–No no bloco f, Lu e Lr no d; He no bloco s |
| `pubchem-attribution.ts` | PubChem PUG View, uma página por elemento | fonte original de cada valor do PubChem | Procura nas seções da PUG View um valor igual ao importado; prioridade NIST > Jefferson Lab > Los Alamos > PubChem Elements. Sem correspondência: fica "PubChem" com nota |

### Formato da configuração eletrônica

Cerne de gás nobre entre colchetes (opcional) e subníveis separados por espaço, sempre com a contagem: `1s1`,
`[Ar] 3d5 4s1`, `[Xe] 4f14 5d10 6s1`. A ordem é a da fonte (NIST: por n, depois l); quem consome deve tratar a lista
sem depender da ordem. O NIST usa às vezes cerne que não é gás nobre ("[Cd] 5p" no índio, "[Hg] 6p" no tálio); o
adaptador expande para o gás nobre ("[Kr] 4d10 5s2 5p1").

### Categoria

`category` é um slug estável: `alkali-metal`, `alkaline-earth-metal`, `transition-metal`, `post-transition-metal`,
`metalloid`, `nonmetal`, `halogen`, `noble-gas`, `lanthanide`, `actinide`. Vem do campo GroupBlock do PubChem; a
tradução para exibição fica na interface.

### Isótopo mais comum

`mostAbundantNuclide(Z)` em `src/data/index.ts` aplica a decisão D7: maior abundância natural; sem ela, maior meia-vida
conhecida (limites não contam); sem nada, `null` ("dado indisponível").

### Checagem cruzada

O `data:validate` confere que a média das massas isotópicas da IAEA, ponderada pelas abundâncias, cai dentro do valor
abreviado do CIAAW ± sua incerteza. Usamos o abreviado porque as abundâncias da IAEA são anteriores às revisões de
2024 do CIAAW: com o intervalo completo, Gd, Lu e Ta ficariam de fora por pouco.

### Mudanças de formato (dataVersion 2026.12-2)

`schemaVersion` continua 1: só entraram campos opcionais (`predicted`, `value` e `conventionalUncertainty` na massa
padrão) e `category` passou de texto livre para a lista acima. Nada no app dependia do texto antigo.

Pendências: energias de ionização sucessivas e linhas espectrais (NIST, decisão D10, Fase 5) e partículas (PDG).

## Licenças e créditos

| Fonte | Licença / termos | Crédito exigido |
|---|---|---|
| CIAAW/IUPAC | Uso educativo livre com referência; uso comercial requer contato | Referência completa, ©, nome e ano |
| NIST ASD (SRD 78) | Copyright do governo dos EUA (15 U.S.C. §290e); subconjunto para uso pessoal e educativo (D10) | Aviso de copyright do NIST (campo `notice` da fonte) e citação |
| Jefferson Lab, Los Alamos, NIST PML, PubChem Elements (via PubChem) | Termos de cada instituição, registrados na fonte | Nome da instituição e link |
| IAEA LiveChart (NUBASE2020, AME2020, ENSDF) | Uso livre com crédito, sem sugerir endosso | Crédito à IAEA e citações |
| NUBASE2020 / AME2020 (artigos) | CC BY 3.0 | Citação |
| CODATA 2022 (NIST) | Valores recomendados publicados | Citação |
| PubChem | Dados agregados; cada valor mantém os termos da fonte original | Ver D9 |

A página “Fontes e limitações” do app é gerada a partir dos cabeçalhos dos JSON, então nunca fica desatualizada.
