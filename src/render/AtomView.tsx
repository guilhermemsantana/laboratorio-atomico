import { orbitalsToRender } from '../scene/derived';
import type { Atom } from '../scene/types';
import { useViewStore } from '../state/viewStore';
import { NucleusView } from './NucleusView';
import { OrbitalCloud } from './OrbitalCloud';
import { ProbabilityShells } from './ProbabilityShells';

export function AtomView({ atom }: { atom: Atom }) {
  const scaleMode = useViewStore((s) => s.scaleMode);
  const seed = useViewStore((s) => s.seed);
  const count = useViewStore((s) => s.pointCount);
  const showShells = useViewStore((s) => s.showProbabilityShells);
  const orbitals = orbitalsToRender(atom);
  return (
    <group position={atom.position} quaternion={atom.orientation}>
      <NucleusView protons={atom.protons} neutrons={atom.neutrons} scaleMode={scaleMode} />
      {orbitals.map((o) => (
        <OrbitalCloud key={`${o.n}${o.l}${o.m}`} Z={o.Z} n={o.n} l={o.l} m={o.m} count={count} seed={seed} />
      ))}
      {/* Esferas de 50/90/99 % do orbital ocupado mais externo, para qualquer átomo (com vários elétrons, aproximação de Slater). */}
      {showShells && <ProbabilityShells atom={atom} />}
    </group>
  );
}
