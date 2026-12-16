/**
 * Eixos x, y, z da cena (CONVENÇÃO VISUAL): passam pelo centro do átomo em foco
 * e ajudam a perceber a orientação no espaço. Cores no padrão usual de
 * programas 3D: x vermelho, y verde, z azul. Lado positivo em linha cheia
 * com seta e rótulo; lado negativo tracejado.
 *
 * (O GizmoHelper do drei foi testado como indicador de canto, mas assume o
 * laço de renderização e fazia as linhas da cena sumirem.)
 */
import { useEffect, useState } from 'react';
import { Html, Line } from '@react-three/drei';
import type { Vec3 } from '../scene/types';

const AXES = [
  { name: 'x', color: '#ff6b6b', dir: [1, 0, 0] as Vec3, rotation: [0, 0, -Math.PI / 2] as Vec3 },
  { name: 'y', color: '#6bdc8b', dir: [0, 1, 0] as Vec3, rotation: [0, 0, 0] as Vec3 },
  { name: 'z', color: '#6b9dff', dir: [0, 0, 1] as Vec3, rotation: [Math.PI / 2, 0, 0] as Vec3 },
];

const scale = (v: Vec3, k: number): Vec3 => [v[0] * k, v[1] * k, v[2] * k];

/** `length` em a₀: até onde vai cada semieixo. */
export function AxesView({ length }: { length: number }) {
  const head = length * 0.04;
  // Mesmo cuidado das esferas: <Html> montado no mesmo quadro do Canvas às vezes some.
  const [labelsReady, setLabelsReady] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setLabelsReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <group>
      {AXES.map((a) => (
        <group key={a.name}>
          <Line points={[[0, 0, 0], scale(a.dir, length)]} color={a.color} lineWidth={1.4} transparent opacity={0.85} />
          <Line
            points={[[0, 0, 0], scale(a.dir, -length)]}
            color={a.color}
            lineWidth={1}
            transparent
            opacity={0.4}
            dashed
            dashSize={length * 0.03}
            gapSize={length * 0.025}
          />
          <mesh position={scale(a.dir, length)} rotation={a.rotation}>
            <coneGeometry args={[head * 0.4, head, 16]} />
            <meshBasicMaterial color={a.color} />
          </mesh>
          {labelsReady && (
            <Html position={scale(a.dir, length + head * 1.6)} center className="axis-label" style={{ color: a.color }}>
              {a.name}
            </Html>
          )}
        </group>
      ))}
    </group>
  );
}
