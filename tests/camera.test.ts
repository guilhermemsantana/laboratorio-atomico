import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { interpolatePose, quickViewPose, recenterPose } from '../src/render/cameraMath';
import { formatLengthPm, niceLength } from '../src/ui/scaleBar';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

describe('câmera livre', () => {
  it('recentralizar mantém a distância e deixa o "para cima" perpendicular à visão', () => {
    const pose = recenterPose({ position: v(3, 4, 5), target: v(1, 1, 1), up: v(0.3, 0.2, 0.9).normalize() }, v(0, 0, 0));
    expect(pose.target.toArray()).toEqual([0, 0, 0]);
    expect(pose.position.length()).toBeCloseTo(v(2, 3, 4).length());
    expect(pose.up.dot(pose.position.clone().normalize())).toBeCloseTo(0);
    expect(pose.up.y).toBeGreaterThan(0);
  });

  it('recentralizar olhando exatamente de cima não gera vetor nulo (sem travar no polo)', () => {
    const pose = recenterPose({ position: v(0, 10, 0), target: v(0, 0, 0), up: v(1, 0, 0) }, v(0, 0, 0));
    expect(pose.up.length()).toBeCloseTo(1);
    expect(Number.isFinite(pose.up.x + pose.up.y + pose.up.z)).toBe(true);
  });

  it('vistas rápidas e interpolação nos extremos', () => {
    const top = quickViewPose('top', v(0, 0, 0), 10);
    expect(top.position.toArray()).toEqual([0, 10, 0]);
    const front = quickViewPose('front', v(0, 0, 0), 10);
    const mid = interpolatePose(front, top, 0.5);
    expect(mid.position.length()).toBeCloseTo(10);
    expect(interpolatePose(front, top, 1).position.distanceTo(top.position)).toBeCloseTo(0);
  });
});

describe('barra de escala', () => {
  it('escolhe comprimentos redondos e unidades adequadas', () => {
    expect(niceLength(7.3)).toBe(5);
    expect(niceLength(180)).toBe(100);
    expect(niceLength(0.03)).toBeCloseTo(0.02);
    expect(formatLengthPm(50)).toBe('50 pm');
    expect(formatLengthPm(0.002)).toBe('2 fm');
    expect(formatLengthPm(2000)).toBe('2 nm');
  });
});
