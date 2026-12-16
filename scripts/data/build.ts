/**
 * npm run data:build
 * Converte as fontes para os JSON embarcados em src/data/.
 *
 * Camadas, da mais fraca para a mais forte:
 *  1. semente manual (scripts/data/seed/), sempre presente;
 *  2. dados baixados pelo pipeline (scripts/data/raw/), se existirem.
 * Sem raw/, o resultado é só a semente: funciona offline e no CI.
 */
import { join } from 'node:path';
import type { ConstantsFile, Element, ElementsFile, Nuclide, NuclidesFile, Source } from '../../src/data/schema';
import { DATA_VERSION, OUT_DIR, RAW_DIR, SEED_DIR, maybeRead, readJson, writeJson } from './lib';
import { IAEA_RAW_FILE, iaeaSource, parseIaeaGroundStates } from './sources/iaea';
import { PUBCHEM_RAW_FILE, parsePubchem, pubchemSource } from './sources/pubchem';

type Seed = {
  sources: Source[];
  elementOverrides: Record<string, Partial<Pick<Element, 'standardAtomicWeight'>>>;
  nuclides: Nuclide[];
  constants: ConstantsFile['constants'];
};
type Names = { elements: { Z: number; symbol: string; name: string }[] };
type Manifest = { file: string; accessedAt: string }[];

function header(sources: Source[]) {
  return { schemaVersion: 1 as const, dataVersion: DATA_VERSION, generatedAt: new Date().toISOString(), sources };
}

function main() {
  const seed = readJson<Seed>(join(SEED_DIR, 'manual.json'));
  const names = readJson<Names>(join(SEED_DIR, 'element-names-pt.json'));
  const manifestText = maybeRead(join(RAW_DIR, 'manifest.json'));
  const manifest: Manifest = manifestText ? (JSON.parse(manifestText) as Manifest) : [];
  const accessed = (file: string) => manifest.find((m) => m.file === file)?.accessedAt;
  const seedSource = (id: string) => {
    const s = seed.sources.find((x) => x.id === id);
    if (!s) throw new Error(`Fonte "${id}" não declarada na semente`);
    return s;
  };

  // ── Elementos ──
  const elementSources: Source[] = [seedSource('element-names-pt'), seedSource('ciaaw-2021')];
  const pubchemRaw = maybeRead(join(RAW_DIR, PUBCHEM_RAW_FILE));
  const pubchem = pubchemRaw ? parsePubchem(pubchemRaw) : null;
  if (pubchem) elementSources.push(pubchemSource(accessed(PUBCHEM_RAW_FILE)));

  const elements: Element[] = names.elements.map(({ Z, symbol, name }) => ({
    Z,
    symbol,
    name: { value: name, source: 'element-names-pt' },
    standardAtomicWeight: seed.elementOverrides[String(Z)]?.standardAtomicWeight ?? null,
    group: null,
    period: null,
    block: null,
    category: null,
    electronegativityPauling: null,
    atomicRadiusPm: null,
    ionizationEnergiesEv: null,
    electronAffinityEv: null,
    oxidationStates: null,
    standardState: null,
    meltingPointK: null,
    boilingPointK: null,
    densityGPerCm3: null,
    yearDiscovered: null,
    groundStateConfiguration: null,
    ...(pubchem?.get(Z) ?? {}),
  }));
  const elementsFile: ElementsFile = { header: header(elementSources), elements };
  writeJson(join(OUT_DIR, 'elements.json'), elementsFile);

  // ── Nuclídeos ──
  const iaeaRaw = maybeRead(join(RAW_DIR, IAEA_RAW_FILE));
  let nuclidesFile: NuclidesFile;
  if (iaeaRaw) {
    const nuclides = parseIaeaGroundStates(iaeaRaw);
    const coverage = [...new Set(nuclides.map((n) => n.Z))].sort((a, b) => a - b);
    nuclidesFile = { header: header([iaeaSource(accessed(IAEA_RAW_FILE))]), completeCoverageZ: coverage, nuclides };
  } else {
    const used = new Set(
      seed.nuclides.flatMap((n) =>
        [n.atomicMassU, n.naturalAbundancePercent, n.halfLife, n.decayModes, n.bindingEnergyPerNucleonKeV]
          .filter((f) => f !== null)
          .map((f) => f!.source),
      ),
    );
    // A semente NÃO declara cobertura completa: um isótopo ausente é "dado indisponível", não "não observado".
    nuclidesFile = {
      header: header([...used].map(seedSource)),
      completeCoverageZ: [],
      nuclides: seed.nuclides,
    };
  }
  writeJson(join(OUT_DIR, 'nuclides.json'), nuclidesFile);

  // ── Constantes ──
  const constSources = [...new Set(Object.values(seed.constants).map((c) => c.source))].map(seedSource);
  writeJson(join(OUT_DIR, 'constants.json'), { header: header(constSources), constants: seed.constants });

  console.log(
    `Gerado: ${elements.length} elementos, ${nuclidesFile.nuclides.length} nuclídeos ` +
      `(${iaeaRaw ? 'IAEA' : 'semente'}), ${pubchem ? 'propriedades do PubChem' : 'sem PubChem'}.`,
  );
}

main();
