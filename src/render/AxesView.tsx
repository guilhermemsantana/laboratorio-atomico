/**
 * Eixos x, y, z (CONVENÇÃO VISUAL) com a origem num canto: o átomo fica no
 * octante positivo e a esfera de referência (99 %) encosta nos três planos
 * coordenados (xy, yz, xz). Assim, nas vistas frente/topo/lado, o contorno da
 * esfera tangencia os dois eixos visíveis. O centro do átomo fica em (R, R, R).
 *
 * Marcas a cada 50 pm e rótulos a cada 100 pm, medidos a partir da origem.
 * Cores no padrão usual de programas 3D: x vermelho, y verde, z azul.
 *
 * (O GizmoHelper do drei foi testado como indicador de canto, mas assume o
 * laço de renderização e fazia as linhas da cena sumirem.)
 */
import { useEffect, useMemo, useState } from 'react';
import { Html, Line } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import type { Vec3 } from '../scene/types';
import { pmToBohr } from '../physics/units';
import { formatNumber } from '../physics/format';

const AXES = [
  { name: 'x', color: '#ff6b6b', dir: [1, 0, 0] as Vec3, tickDir: [0, 1, 0] as Vec3, rotation: [0, 0, -Math.PI / 2] as Vec3 },
  { name: 'y', color: '#6bdc8b', dir: [0, 1, 0] as Vec3, tickDir: [1, 0, 0] as Vec3, rotation: [0, 0, 0] as Vec3 },
  { name: 'z', color: '#6b9dff', dir: [0, 0, 1] as Vec3, tickDir: [0, 1, 0] as Vec3, rotation: [Math.PI / 2, 0, 0] as Vec3 },
];

const TICK_PM = 50;
const LABEL_EVERY_PM = 100;

const scale = (v: Vec3, k: number): Vec3 => [v[0] * k, v[1] * k, v[2] * k];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/**
 * @param atomPosition centro do átomo (a₀)
 * @param boundaryRadius raio da esfera que deve encostar nos planos (a₀)
 */
export function AxesView({ atomPosition, boundaryRadius }: { atomPosition: Vec3; boundaryRadius: number }) {
  const R = boundaryRadius;
  const origin: Vec3 = [atomPosition[0] - R, atomPosition[1] - R, atomPosition[2] - R];
  const length = 2 * R * 1.25;
  const head = length * 0.03;
  const tickSize = length * 0.012;

  const ticks = useMemo(() => {
    const out: { pm: number; at: number }[] = [];
    for (let pm = TICK_PM; pmToBohr(pm) < length - head * 1.5; pm += TICK_PM) out.push({ pm, at: pmToBohr(pm) });
    return out;
  }, [length, head]);

  // Mesmo cuidado das esferas: <Html> montado no mesmo quadro do Canvas às vezes some.
  const [labelsReady, setLabelsReady] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setLabelsReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  // Eixo apontando quase para a câmera: seus rótulos de marca se empilhariam na origem; escondemos.
  const [edgeOn, setEdgeOn] = useState<Record<string, boolean>>({});
  useFrame(({ camera }) => {
    const view = camera.getWorldDirection(camera.position.clone());
    const next: Record<string, boolean> = {};
    let changed = false;
    for (const a of AXES) {
      const cos = Math.abs(view.x * a.dir[0] + view.y * a.dir[1] + view.z * a.dir[2]);
      next[a.name] = cos > 0.93;
      if (next[a.name] !== (edgeOn[a.name] ?? false)) changed = true;
    }
    if (changed) setEdgeOn(next);
  });

  return (
    <group position={origin}>
      {AXES.map((a) => (
        <group key={a.name}>
          <Line points={[[0, 0, 0], scale(a.dir, length)]} color={a.color} lineWidth={1.4} transparent opacity={0.85} />
          <mesh position={scale(a.dir, length)} rotation={a.rotation}>
            <coneGeometry args={[head * 0.4, head, 16]} />
            <meshBasicMaterial color={a.color} />
          </mesh>
          {ticks.map((t) => {
            const p = scale(a.dir, t.at);
            const major = t.pm % LABEL_EVERY_PM === 0;
            const k = major ? tickSize * 1.6 : tickSize;
            return (
              <Line
                key={t.pm}
                points={[add(p, scale(a.tickDir, -k)), add(p, scale(a.tickDir, k))]}
                color={a.color}
                lineWidth={1}
                transparent
                opacity={major ? 0.8 : 0.45}
              />
            );
          })}
          {labelsReady && (
            <>
              {!edgeOn[a.name] && (
                <Html position={scale(a.dir, length + head * 1.6)} center className="axis-label" style={{ color: a.color }}>
                  {a.name}
                </Html>
              )}
              {!edgeOn[a.name] &&
                ticks
                .filter((t) => t.pm % LABEL_EVERY_PM === 0)
                .map((t) => (
                  <Html
                    key={`l${t.pm}`}
                    position={add(scale(a.dir, t.at), scale(a.tickDir, -tickSize * 4))}
                    center
                    className="axis-tick-label"
                    style={{ color: a.color }}
                  >
                    {formatNumber(t.pm)}
                  </Html>
                ))}
            </>
          )}
        </group>
      ))}
      {labelsReady && (
        <Html position={[-head, -head, -head]} center className="axis-tick-label axis-origin">
          0 pm
        </Html>
      )}
      {/* Projeção do centro do átomo em cada plano coordenado: mostra que ele está em (R, R, R). */}
      {AXES.map((a) => (
        <Line
          key={`proj-${a.name}`}
          points={[scale([R, R, R], 1), add(scale([R, R, R], 1), scale(a.dir, -R))]}
          color="#ffffff"
          transparent
          opacity={0.18}
          lineWidth={1}
          dashed
          dashSize={R * 0.05}
          gapSize={R * 0.05}
        />
      ))}
    </group>
  );
}
