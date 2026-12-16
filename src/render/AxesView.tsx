/**
 * Eixos x, y, z (CONVENÇÃO VISUAL) com a origem num canto: o átomo fica no
 * octante positivo e a esfera de referência (99 %) encosta nos três planos
 * coordenados (xy, yz, xz). Assim, nas vistas frente/topo/lado, o contorno da
 * esfera tangencia os dois eixos visíveis. O centro do átomo fica em (R, R, R).
 *
 * O raio R vem do orbital ocupado mais externo do átomo em foco (o mesmo das
 * esferas; ver physics/referenceShell.ts), então os eixos se reajustam a cada
 * intervenção. Sem nuvem (núcleo nu, nada na cena), usa o 1s do hidrogênio.
 *
 * Rótulos a cada 100 pm (com uma marca intermediária a cada 50 pm), medidos a
 * partir da origem. Em átomos grandes o passo cresce (200, 500, 1000 pm...)
 * para não passar de ~8 rótulos por eixo.
 * Cores no padrão usual de programas 3D: x vermelho, y verde, z azul.
 *
 * (O GizmoHelper do drei foi testado como indicador de canto, mas assume o
 * laço de renderização e fazia as linhas da cena sumirem.)
 */
import { useEffect, useMemo, useState } from 'react';
import { Html, Line } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import type { Atom, Vec3 } from '../scene/types';
import { FALLBACK_REFERENCE, referenceShellOf } from './referenceShellOf';
import { bohrToPm, pmToBohr } from '../physics/units';
import { formatNumber } from '../physics/format';

const AXES = [
  { name: 'x', color: '#ff6b6b', dir: [1, 0, 0] as Vec3, tickDir: [0, 1, 0] as Vec3, rotation: [0, 0, -Math.PI / 2] as Vec3 },
  { name: 'y', color: '#6bdc8b', dir: [0, 1, 0] as Vec3, tickDir: [1, 0, 0] as Vec3, rotation: [0, 0, 0] as Vec3 },
  { name: 'z', color: '#6b9dff', dir: [0, 0, 1] as Vec3, tickDir: [0, 1, 0] as Vec3, rotation: [Math.PI / 2, 0, 0] as Vec3 },
];

const LABEL_STEPS_PM = [100, 200, 500, 1000, 2000, 5000, 10000];
const MAX_LABELS = 8;

/** Passo dos rótulos (pm) para um eixo de `lengthPm`: o menor da lista com no máximo MAX_LABELS rótulos. */
export function labelStepPm(lengthPm: number): number {
  return LABEL_STEPS_PM.find((s) => lengthPm / s <= MAX_LABELS) ?? LABEL_STEPS_PM[LABEL_STEPS_PM.length - 1]!;
}

const scale = (v: Vec3, k: number): Vec3 => [v[0] * k, v[1] * k, v[2] * k];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** @param atom átomo em foco (ou `null`): os eixos envolvem a esfera de 99 % dele. */
export function AxesView({ atom }: { atom: Pick<Atom, 'position' | 'protons' | 'neutrons' | 'electrons'> | null }) {
  const atomPosition: Vec3 = atom?.position ?? [0, 0, 0];
  const R = ((atom && referenceShellOf(atom)) ?? FALLBACK_REFERENCE).radii[0.99];
  const origin: Vec3 = [atomPosition[0] - R, atomPosition[1] - R, atomPosition[2] - R];
  const length = 2 * R * 1.25;
  const head = length * 0.03;
  const tickSize = length * 0.012;

  const labelEvery = labelStepPm(bohrToPm(length));
  const tickPm = labelEvery / 2;
  const ticks = useMemo(() => {
    const out: { pm: number; at: number }[] = [];
    for (let pm = tickPm; pmToBohr(pm) < length - head * 1.5; pm += tickPm) out.push({ pm, at: pmToBohr(pm) });
    return out;
  }, [length, head, tickPm]);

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
            const major = t.pm % labelEvery === 0;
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
                .filter((t) => t.pm % labelEvery === 0)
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
