import {
  IndiaDataBundle,
  IndiaOverview,
  IndiaRecord,
  ModelPerformance,
  PredictionInputs,
  PredictionResult,
  FutureProjectionBundle,
  FutureEnvironmentBundle,
} from '../types/indiaAgriculture';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(
  /\/+$/,
  '',
);

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...init,
      signal: controller.signal,
    });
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
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('The request timed out. Verify that the FastAPI backend is running on port 8000.');
    }
    if (error instanceof TypeError) {
      throw new Error(`Unable to reach the FastAPI backend at ${API_BASE}.`);
    }
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function fetchIndiaData(): Promise<IndiaDataBundle> {
  const [overview, records, performance, future, futureEnvironment] = await Promise.all([
    requestJson<IndiaOverview>('/api/overview'),
    requestJson<IndiaRecord[]>('/api/records'),
    requestJson<ModelPerformance>('/api/model-performance'),
    requestJson<FutureProjectionBundle>('/api/future-projections'),
    requestJson<FutureEnvironmentBundle>('/api/estimated-environment'),
  ]);
  return { overview, records, performance, future, futureEnvironment };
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
