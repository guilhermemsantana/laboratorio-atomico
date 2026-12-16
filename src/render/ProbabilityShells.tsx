/**
 * Esferas de referência da nuvem: contêm 50 %, 90 % e 99 % da probabilidade
 * de encontrar o elétron. Não são uma borda real do átomo (a nuvem não tem
 * borda); são uma régua visual, rotulada como tal na legenda.
 *
 * Cada esfera é desenhada como uma superfície quase transparente mais um
 * contorno que sempre encara a câmera, para o limite ficar legível de
 * qualquer ângulo.
 */
import { useEffect, useMemo, useState } from 'react';
import { Billboard, Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import { bohrToPm } from '../physics/units';
import { radiusEnclosingProbability } from '../physics/orbitalSampling';
import { formatNumber } from '../physics/format';

// Ênfase crescente de dentro para fora (pedido do usuário): 50 % mais clara, 90 % intermediária, 99 % mais marcada,
// todas discretas para não competir com a nuvem.
export const SHELL_PROBABILITIES = [
  { p: 0.5, color: '#8fd4ff', opacity: 0.22, lineWidth: 1, surfaceOpacity: 0.008, dashed: true, labelOpacity: 0.55 },
  { p: 0.9, color: '#a8ddff', opacity: 0.38, lineWidth: 1, surfaceOpacity: 0.012, dashed: true, labelOpacity: 0.75 },
  { p: 0.99, color: '#c4e8ff', opacity: 0.55, lineWidth: 1.2, surfaceOpacity: 0.018, dashed: false, labelOpacity: 0.9 },
] as const;

const CIRCLE_SEGMENTS = 128;
const unitCircle: [number, number, number][] = Array.from({ length: CIRCLE_SEGMENTS + 1 }, (_, i) => {
  const a = (i / CIRCLE_SEGMENTS) * Math.PI * 2;
  return [Math.cos(a), Math.sin(a), 0];
});

export function ProbabilityShells({ n, l, Z }: { n: number; l: number; Z: number }) {
  const shells = useMemo(
    () => SHELL_PROBABILITIES.map((s) => ({ ...s, radius: radiusEnclosingProbability(n, l, Z, s.p) })),
    [n, l, Z],
  );

  // Os rótulos <Html> só montam depois do primeiro quadro: montados junto com o
  // Canvas, o drei às vezes perde o primeiro deles.
  const [labelsReady, setLabelsReady] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setLabelsReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <group>
      {shells.map((s) => (
        <group key={s.p}>
          <mesh renderOrder={-1}>
            <sphereGeometry args={[s.radius, 64, 48]} />
            <meshBasicMaterial color={s.color} transparent opacity={s.surfaceOpacity} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
          <Billboard>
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
            />
            {labelsReady && (
              <Html
                position={[s.radius * Math.SQRT1_2, s.radius * Math.SQRT1_2, 0]}
                className="shell-label"
                style={{ opacity: s.labelOpacity }}
                zIndexRange={[5, 0]}
              >
                {formatNumber(s.p * 100)}% · {formatNumber(bohrToPm(s.radius), { maximumFractionDigits: 0 })} pm
              </Html>
            )}
          </Billboard>
        </group>
      ))}
    </group>
  );
}
