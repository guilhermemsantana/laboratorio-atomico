/**
 * Cliente do worker de nuvens, com cache por chave (Z, n, l, m, pontos, semente).
 * `clearCloudCache()` faz parte do "novo experimento" (sem resíduos).
 */
import type { OrbitalSampleRequest } from '../physics/orbitalSampling';
import type { CloudWorkerRequest, CloudWorkerResponse } from './orbitalCloud.worker';

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, { resolve: (p: Float32Array) => void; reject: (e: Error) => void }>();
const cache = new Map<string, Promise<Float32Array>>();

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./orbitalCloud.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<CloudWorkerResponse>) => {
      const p = pending.get(e.data.id);
      if (!p) return;
      pending.delete(e.data.id);
      if ('points' in e.data) p.resolve(e.data.points);
      else p.reject(new Error(e.data.error));
    };
  }
  return worker;
}

export function cloudKey(r: OrbitalSampleRequest): string {
  return `${r.Z}|${r.n}|${r.l}|${r.m}|${r.count}|${r.seed}`;
}

export function requestCloud(request: OrbitalSampleRequest): Promise<Float32Array> {
  const key = cloudKey(request);
  const cached = cache.get(key);
  if (cached) return cached;
  const promise = new Promise<Float32Array>((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    getWorker().postMessage({ id, request } satisfies CloudWorkerRequest);
  });
  cache.set(key, promise);
  promise.catch(() => cache.delete(key));
  return promise;
}

export function clearCloudCache(): void {
  cache.clear();
}
