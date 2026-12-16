/// <reference lib="webworker" />
/**
 * Web Worker: amostra a nuvem de pontos fora da thread principal,
 * para a interface não travar com centenas de milhares de pontos.
 */
import { sampleOrbitalPoints, type OrbitalSampleRequest } from '../physics/orbitalSampling';

export type CloudWorkerRequest = { id: number; request: OrbitalSampleRequest };
export type CloudWorkerResponse = { id: number; points: Float32Array } | { id: number; error: string };

self.onmessage = (event: MessageEvent<CloudWorkerRequest>) => {
  const { id, request } = event.data;
  try {
    const points = sampleOrbitalPoints(request);
    (self as unknown as Worker).postMessage({ id, points } satisfies CloudWorkerResponse, [points.buffer]);
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, error: String(err) } satisfies CloudWorkerResponse);
  }
};
