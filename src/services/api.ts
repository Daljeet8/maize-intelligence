import {
  DataSourceMode,
  DistrictCoord,
  EnvironmentalFeatures,
  ModelName,
  PredictionRequest,
  PredictionResponse,
  ResearchDatasetBundle,
} from '../types/agriculture';
import { getDemoResearchBundle, predictInDemoMode } from '../data/demoResearchData';
import { buildResearchBundle } from '../utils/statistics';

const DEFAULT_API_BASE = import.meta.env.VITE_API_BASE_URL || '';

export interface ApiConnectionConfig {
  mode: DataSourceMode;
  backendUrl: string;
}

export async function checkBackendHealth(backendUrl: string): Promise<{
  reachable: boolean;
  message: string;
}> {
  const base = (backendUrl || DEFAULT_API_BASE).replace(/\/+$/, '');
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`${base}/api/overview`, { signal: controller.signal });
    window.clearTimeout(timer);
    if (!res.ok) {
      return { reachable: false, message: `Backend returned HTTP ${res.status}` };
    }
    return { reachable: true, message: 'Connected to FastAPI ML backend.' };
  } catch (err) {
    return {
      reachable: false,
      message:
        err instanceof Error && err.name === 'AbortError'
          ? 'Backend connection timed out.'
          : 'FastAPI backend not reachable at this URL.',
    };
  }
}

export async function fetchResearchBundleFromBackend(
  backendUrl: string,
): Promise<ResearchDatasetBundle> {
  const base = (backendUrl || DEFAULT_API_BASE).replace(/\/+$/, '');

  const [overviewRes, districtsRes, perfRes, envRes, predsRes] = await Promise.all([
    fetch(`${base}/api/overview`),
    fetch(`${base}/api/districts`),
    fetch(`${base}/api/model-performance`),
    fetch(`${base}/api/environmental-analysis`),
    fetch(`${base}/api/predictions`),
  ]);

  if (!overviewRes.ok || !predsRes.ok) {
    throw new Error('Failed to load project data from FastAPI backend.');
  }

  const overview = await overviewRes.json();
  const districtsData: DistrictCoord[] = districtsRes.ok ? await districtsRes.json() : [];
  const perfData = perfRes.ok ? await perfRes.json() : null;
  const envData = envRes.ok ? await envRes.json() : null;
  const records = await predsRes.json();

  const bundle = buildResearchBundle(
    records,
    'backend',
    overview?.dataset_name || 'Connected Colab ML Backend',
    envData?.feature_importance,
  );

  if (districtsData.length > 0) {
    bundle.districts = districtsData;
  }
  if (perfData?.models?.length > 0) {
    bundle.models = perfData.models;
    bundle.bestModel = perfData.best_model ?? bundle.bestModel;
  }
  return bundle;
}

export async function submitYieldPrediction(
  payload: PredictionRequest,
  bundle: ResearchDatasetBundle,
  backendUrl: string,
): Promise<PredictionResponse> {
  // Validate required fields before sending
  const numericFields: Array<keyof EnvironmentalFeatures> = [
    'Temperature_Mean',
    'Temperature_Max',
    'Temperature_Min',
    'Humidity_Mean',
    'Wind_Speed_Mean',
    'Pressure_Mean',
    'Solar_Radiation_Mean',
    'Rainfall_Total',
    'Lat',
    'Lon',
    'Year',
  ];

  for (const field of numericFields) {
    const val = payload[field];
    if (typeof val !== 'number' || !Number.isFinite(val)) {
      throw new Error(`Invalid numeric value provided for ${field}.`);
    }
  }
  if (!payload.District || payload.District.trim().length === 0) {
    throw new Error('District selection is required.');
  }
  if (payload.Temperature_Min > payload.Temperature_Max) {
    throw new Error('Minimum Temperature cannot exceed Maximum Temperature.');
  }

  if (bundle.mode === 'backend') {
    const base = (backendUrl || DEFAULT_API_BASE).replace(/\/+$/, '');
    const res = await fetch(`${base}/api/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      let detail = `Prediction request failed (HTTP ${res.status})`;
      try {
        const errJson = await res.json();
        if (errJson?.detail) detail = String(errJson.detail);
      } catch {
        // ignore JSON parse failure
      }
      throw new Error(detail);
    }

    const data = await res.json();
    return {
      predicted_yield: Number(data.predicted_yield),
      unit: 't/ha',
      model_used: (data.model_used || payload.model_name) as ModelName,
      district: data.district || payload.District,
      year: Number(data.year ?? payload.Year),
      inputs: { ...payload },
      historical_actual_yield:
        data.historical_actual_yield !== undefined && data.historical_actual_yield !== null
          ? Number(data.historical_actual_yield)
          : null,
      difference:
        data.difference !== undefined && data.difference !== null
          ? Number(data.difference)
          : null,
      source_mode: 'backend',
      message:
        data.message ||
        `Prediction generated using the trained ${payload.model_name} pipeline.`,
    };
  }

  // Demo Mode or Uploaded CSV Browser Preview Mode
  const { predictedYield, historicalActual } = predictInDemoMode(
    payload,
    payload.model_name,
    bundle,
  );
  const difference =
    historicalActual !== null ? Number((predictedYield - historicalActual).toFixed(3)) : null;

  return {
    predicted_yield: predictedYield,
    unit: 't/ha',
    model_used: payload.model_name,
    district: payload.District,
    year: payload.Year,
    inputs: { ...payload },
    historical_actual_yield: historicalActual,
    difference,
    source_mode: bundle.mode,
    message:
      bundle.mode === 'uploaded'
        ? `Browser preview estimate using ${payload.model_name}. Connect FastAPI backend to execute your serialized scikit-learn .joblib pipeline.`
        : `Demo Mode estimate using simulated ${payload.model_name} pipeline. Connect FastAPI backend for live notebook model inference.`,
  };
}

export function getInitialBundle(): ResearchDatasetBundle {
  return getDemoResearchBundle();
}
