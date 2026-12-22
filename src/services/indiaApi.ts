import {
  IndiaDataBundle,
  IndiaOverview,
  IndiaRecord,
  ModelPerformance,
  PredictionInputs,
  PredictionResult,
} from '../types/indiaAgriculture';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(
  /\/+$/,
  '',
);

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, init);
  if (!response.ok) {
    let detail = `Request failed (HTTP ${response.status})`;
    try {
      const body = await response.json();
      if (body?.detail) detail = String(body.detail);
    } catch {
      // The response may not contain JSON.
    }
    throw new Error(detail);
  }
  return response.json() as Promise<T>;
}

export async function fetchIndiaData(): Promise<IndiaDataBundle> {
  const [overview, records, performance] = await Promise.all([
    requestJson<IndiaOverview>('/api/overview'),
    requestJson<IndiaRecord[]>('/api/records'),
    requestJson<ModelPerformance>('/api/model-performance'),
  ]);
  return { overview, records, performance };
}

export function predictIndiaYield(
  state: string,
  district: string,
  agriculturalYear: string,
  inputs: PredictionInputs,
): Promise<PredictionResult> {
  return requestJson<PredictionResult>('/api/predict', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      State: state,
      District: district,
      Agricultural_Year: agriculturalYear,
      ...inputs,
    }),
  });
}
