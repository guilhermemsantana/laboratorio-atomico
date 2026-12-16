/**
 * CONTRATO DOS DADOS CIENTÍFICOS EMBARCADOS.
 *
 * Todo JSON em src/data/ é gerado por `npm run data:build` e validado por
 * `npm run data:validate` usando estes esquemas. Regras:
 *  - Nenhum valor sem fonte: todo número científico é um `Sourced<T>`, que
 *    carrega o id da fonte (declarada no cabeçalho do arquivo).
 *  - Valor ausente na fonte é `null` e a interface mostra "dado indisponível".
 *  - Unidades estão no NOME do campo (ex.: `halfLifeSeconds`, `massU`).
 *
 * Mudou o formato? Incremente `schemaVersion` do arquivo e documente em
 * docs/DATA.md.
 */
import { z } from 'zod';

export const SourceSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  url: z.string().url(),
  version: z.string().min(1),
  license: z.string().min(1),
  citation: z.string().min(1),
  accessedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /**
   * Como o dado entrou no projeto:
   *  - "pipeline": baixado e convertido automaticamente por scripts/data;
   *  - "manual-transcription": transcrito à mão de publicação da fonte (semente
   *    usada até o pipeline rodar com acesso à rede; ver docs/DATA.md);
   *  - "derived": calculado por regra documentada a partir de outro dado (ex.:
   *    grupo, período e bloco a partir de Z e do formato da tabela da IUPAC).
   */
  provenance: z.enum(['pipeline', 'manual-transcription', 'derived']),
  notice: z.string().optional(),
});
export type Source = z.infer<typeof SourceSchema>;

export const DatasetHeaderSchema = z.object({
  schemaVersion: z.literal(1),
  dataVersion: z.string().regex(/^\d{4}\.\d{2}-\d+$/),
  generatedAt: z.string(),
  sources: z.array(SourceSchema).min(1),
});
export type DatasetHeader = z.infer<typeof DatasetHeaderSchema>;

/**
 * Valor com fonte. `source` é o `id` de uma fonte do cabeçalho do mesmo arquivo.
 * `predicted: true` marca valor teórico (previsto ou calculado), não medido: a
 * interface mostra o selo "previsto".
 */
export const sourced = <T extends z.ZodType>(value: T) =>
  z.object({ value, source: z.string().min(1), note: z.string().optional(), predicted: z.boolean().optional() });
export type Sourced<T> = { value: T; source: string; note?: string; predicted?: boolean };

// ─── Elementos ───────────────────────────────────────────────────────────────

/** Categorias químicas (slugs estáveis; a tradução para exibição fica na interface). */
export const ElementCategorySchema = z.enum([
  'alkali-metal',
  'alkaline-earth-metal',
  'transition-metal',
  'post-transition-metal',
  'metalloid',
  'nonmetal',
  'halogen',
  'noble-gas',
  'lanthanide',
  'actinide',
]);
export type ElementCategory = z.infer<typeof ElementCategorySchema>;

export const StandardAtomicWeightSchema = z.object({
  /** Valor abreviado do CIAAW para uso geral (ex.: 1,0080 para H). */
  conventional: z.number().positive(),
  /** Intervalo [mín, máx] quando o CIAAW publica a massa como intervalo. */
  interval: z.tuple([z.number().positive(), z.number().positive()]).nullable(),
  /** Incerteza padrão do valor completo, quando não é intervalo. */
  uncertainty: z.number().nonnegative().nullable(),
  /** Valor completo com mais algarismos, quando não é intervalo (ex.: 4,002602 para He). */
  value: z.number().positive().nullable().optional(),
  /** Incerteza do valor abreviado (ex.: ± 0,0002 para H). */
  conventionalUncertainty: z.number().nonnegative().nullable().optional(),
});

/** Formato normalizado da configuração eletrônica (ver groundStateConfiguration). */
const CONFIGURATION = z.string().min(2).regex(/^(\[[A-Z][a-z]?\])?( ?\d+[spdfg]\d+)*$/);

export const ElementSchema = z.object({
  Z: z.number().int().min(1).max(118),
  symbol: z.string().regex(/^[A-Z][a-z]{0,2}$/),
  /** Nome em português do Brasil. */
  name: sourced(z.string().min(1)),
  /** Massa atômica padrão em u. `null` para elementos sem composição isotópica natural definida. */
  standardAtomicWeight: sourced(StandardAtomicWeightSchema).nullable(),
  /** Grupo IUPAC 1–18. `null` para La–Yb e Ac–No, que a IUPAC mostra em série separada. */
  group: sourced(z.number().int().min(1).max(18)).nullable(),
  period: sourced(z.number().int().min(1).max(7)).nullable(),
  block: sourced(z.enum(['s', 'p', 'd', 'f'])).nullable(),
  category: sourced(ElementCategorySchema).nullable(),
  electronegativityPauling: sourced(z.number()).nullable(),
  atomicRadiusPm: sourced(z.number().positive()).nullable(),
  ionizationEnergiesEv: sourced(z.array(z.number().positive())).nullable(),
  electronAffinityEv: sourced(z.number()).nullable(),
  oxidationStates: sourced(z.array(z.number().int())).nullable(),
  standardState: sourced(z.enum(['solid', 'liquid', 'gas', 'unknown'])).nullable(),
  meltingPointK: sourced(z.number().positive()).nullable(),
  boilingPointK: sourced(z.number().positive()).nullable(),
  densityGPerCm3: sourced(z.number().positive()).nullable(),
  yearDiscovered: sourced(z.union([z.number().int(), z.literal('antiquity')])).nullable(),
  /**
   * Configuração do estado fundamental do átomo neutro. Formato normalizado:
   * cerne de gás nobre entre colchetes (opcional) e subníveis separados por
   * espaço, sempre com a contagem explícita, na ordem da fonte (NIST: por n,
   * depois l). Ex.: "1s1", "[Ar] 3d5 4s1", "[Xe] 4f14 5d10 6s1".
   * `predicted: true` quando a configuração é teórica.
   */
  groundStateConfiguration: sourced(CONFIGURATION).nullable(),
  /** Configuração do estado fundamental do cátion de carga +1 (mesmo formato). Usada pelos íons (D11). */
  cationGroundStateConfiguration: sourced(CONFIGURATION).nullable(),
});
export type Element = z.infer<typeof ElementSchema>;

export const ElementsFileSchema = z.object({
  header: DatasetHeaderSchema,
  elements: z.array(ElementSchema),
});
export type ElementsFile = z.infer<typeof ElementsFileSchema>;

// ─── Nuclídeos (isótopos) ─────────────────────────────────────────────────────

export const DecayModeSchema = z.enum([
  'alpha',
  'beta-minus',
  'beta-plus',
  'electron-capture',
  'beta-plus-or-electron-capture',
  'proton-emission',
  'neutron-emission',
  'spontaneous-fission',
  'isomeric-transition',
  'other',
]);
export type DecayMode = z.infer<typeof DecayModeSchema>;

export const HalfLifeSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('stable') }),
  z.object({
    kind: z.literal('radioactive'),
    seconds: z.number().positive().nullable(),
    /** Como a fonte publica (ex.: 12,32 anos), para exibir sem conversões estranhas. */
    display: z.object({ value: z.number().positive(), unit: z.string() }).nullable(),
  }),
]);

export const NuclideSchema = z.object({
  Z: z.number().int().min(0).max(118),
  N: z.number().int().min(0),
  /** Massa atômica do nuclídeo (átomo neutro) em u. */
  atomicMassU: sourced(z.number().positive()).nullable(),
  /** Abundância natural em %, com intervalo quando a fonte dá faixa. */
  naturalAbundancePercent: sourced(
    z.object({
      /** Valor representativo, quando a fonte publica um. */
      value: z.number().min(0).max(100).nullable(),
      /** Faixa de variação natural [mín, máx] em %, quando a fonte publica. */
      range: z.tuple([z.number().min(0).max(100), z.number().min(0).max(100)]).nullable(),
    }),
  ).nullable(),
  halfLife: sourced(HalfLifeSchema).nullable(),
  decayModes: sourced(
    z.array(z.object({ mode: DecayModeSchema, branchingPercent: z.number().min(0).max(100).nullable() })),
  ).nullable(),
  bindingEnergyPerNucleonKeV: sourced(z.number()).nullable(),
});
export type Nuclide = z.infer<typeof NuclideSchema>;

export const NuclidesFileSchema = z.object({
  header: DatasetHeaderSchema,
  /**
   * Valores de Z cuja lista de nuclídeos observados está COMPLETA neste arquivo.
   * Para esses Z, um (Z, N) ausente significa "não observado"; para os demais,
   * significa "dado indisponível". Isso evita afirmar que algo não existe só
   * porque não temos o dado.
   */
  completeCoverageZ: z.array(z.number().int().min(0).max(118)),
  nuclides: z.array(NuclideSchema),
});
export type NuclidesFile = z.infer<typeof NuclidesFileSchema>;

// ─── Constantes físicas ───────────────────────────────────────────────────────

export const ConstantsFileSchema = z.object({
  header: DatasetHeaderSchema,
  constants: z.record(
    z.string(),
    z.object({ value: z.number(), unit: z.string(), uncertainty: z.number().nullable(), source: z.string(), label: z.string() }),
  ),
});
export type ConstantsFile = z.infer<typeof ConstantsFileSchema>;
