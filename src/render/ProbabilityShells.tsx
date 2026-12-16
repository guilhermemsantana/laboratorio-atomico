/**
 * Esferas de referência da nuvem: contêm 50 %, 90 % e 99 % da probabilidade
 * de encontrar o elétron. Não são uma borda real do átomo (a nuvem não tem
 * borda); são uma régua visual, rotulada como tal na legenda.
 *
 * Cada esfera é desenhada como uma superfície quase transparente mais um
 * contorno que sempre encara a câmera, para o limite ficar legível de
 * qualquer ângulo.
 *
 * Valem para qualquer átomo: o raio vem do orbital ocupado mais externo
 * (ver physics/referenceShell.ts). Com um elétron só é cálculo exato; com
 * vários, orbital hidrogenoide com carga efetiva de Slater, rotulado na cena
 * como "Aproximação (Slater)".
 */
import { useEffect, useMemo, useState } from 'react';
import { Billboard, Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import { bohrToPm } from '../physics/units';
import { formatNumber } from '../physics/format';
import type { Atom } from '../scene/types';
import { referenceShellOf } from './referenceShellOf';

// Ênfase crescente de dentro para fora (pedido do usuário): 50 % mais clara, 90 % intermediária, 99 % mais marcada,
// todas discretas para não competir com a nuvem. Linhas quase brancas e desenhadas por cima da nuvem:
// em azul, a de 50 % sumia dentro da parte mais densa (brilho aditivo).
export const SHELL_PROBABILITIES = [
  { p: 0.5, color: '#ffffff', opacity: 0.5, lineWidth: 1, surfaceOpacity: 0.008, dashed: true, labelOpacity: 0.55 },
  { p: 0.9, color: '#eef8ff', opacity: 0.58, lineWidth: 1.1, surfaceOpacity: 0.012, dashed: true, labelOpacity: 0.75 },
  { p: 0.99, color: '#dff2ff', opacity: 0.66, lineWidth: 1.3, surfaceOpacity: 0.018, dashed: false, labelOpacity: 0.9 },
] as const;

const CIRCLE_SEGMENTS = 128;
const unitCircle: [number, number, number][] = Array.from({ length: CIRCLE_SEGMENTS + 1 }, (_, i) => {
  const a = (i / CIRCLE_SEGMENTS) * Math.PI * 2;
  return [Math.cos(a), Math.sin(a), 0];
});

export function ProbabilityShells({ atom }: { atom: Pick<Atom, 'protons' | 'neutrons' | 'electrons'> }) {
  const ref = referenceShellOf(atom);
  const shells = useMemo(() => (ref ? SHELL_PROBABILITIES.map((s) => ({ ...s, radius: ref.radii[s.p] })) : []), [ref]);

  // Os rótulos <Html> só montam depois do primeiro quadro: montados junto com o
  // Canvas, o drei às vezes perde o primeiro deles.
  const [labelsReady, setLabelsReady] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setLabelsReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  if (!ref) return null;
  const approx = ref.nature === 'approximation';

  return (
    <group>
      {shells.map((s) => (
        <group key={s.p}>
          <mesh renderOrder={-1}>
            <sphereGeometry args={[s.radius, 64, 48]} />
            <meshBasicMaterial color={s.color} transparent opacity={s.surfaceOpacity} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
          <Billboard>
            {/* Halo escuro por baixo: dá contraste à linha dentro da parte mais brilhante da nuvem. */}
            <Line
              points={unitCircle.map(([x, y, z]) => [x * s.radius, y * s.radius, z] as [number, number, number])}
              color="#04060c"
              transparent
              opacity={0.4}
              lineWidth={s.lineWidth + 2}
              dashed={s.dashed}
              dashSize={s.radius * 0.06}
              gapSize={s.radius * 0.05}
              depthWrite={false}
              depthTest={false}
              renderOrder={9}
            />
            <Line
              points={unitCircle.map(([x, y, z]) => [x * s.radius, y * s.radius, z] as [number, number, number])}
              color={s.color}
              transparent
              opacity={s.opacity}
              lineWidth={s.lineWidth}
              dashed={s.dashed}
              dashSize={s.radius * 0.06}
              gapSize={s.radius * 0.05}
              depthWrite={false}
              depthTest={false}
              renderOrder={10}
            />
            {labelsReady && (
              <Html
                position={[s.radius * Math.SQRT1_2, s.radius * Math.SQRT1_2, 0]}
                className="shell-label"
                style={{ opacity: s.labelOpacity }}
                zIndexRange={[5, 0]}
              >
                {formatNumber(s.p * 100)}% · {formatNumber(bohrToPm(s.radius), { maximumFractionDigits: 0 })} pm
                {s.p === 0.99 && (
                  <div style={{ marginTop: 2, fontSize: 10.5 }}>
                    orbital {ref.label}
                    {approx && (
                      <>
                        {' · '}
                        <span
                          className="badge badge-approximation"
                          title={`Raio calculado com orbital hidrogenoide e carga efetiva de Slater (Zef ≈ ${formatNumber(ref.charge, { maximumFractionDigits: 2 })}). Ignora a correlação entre elétrons; para camadas n ≥ 4 o raio sai maior que o real.${ref.chargeClamped ? ' Aqui a carga efetiva calculada ficou quase nula (elétrons demais para o núcleo) e foi limitada.' : ''}`}
                        >
                          Aproximação (Slater) · Zef ≈ {formatNumber(ref.charge, { maximumFractionDigits: 2 })}
                        </span>
                      </>
                    )}
                  </div>
                )}
              </Html>
            )}
          </Billboard>
        </group>
      ))}
    </group>
  );
}
