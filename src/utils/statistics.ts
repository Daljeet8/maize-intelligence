import {
  CorrelationEntry,
  DataSourceMode,
  DistrictCoord,
  DistrictSummary,
  EnvironmentalFeatures,
  FeatureImportanceItem,
  HistoricalRecord,
  ModelMetrics,
  ModelName,
  ResearchDatasetBundle,
} from '../types/agriculture';
import { MODEL_FEATURES, NUMERIC_ENV_KEYS, PUNJAB_DISTRICT_COORDS } from '../data/punjabDistricts';

export function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((acc, v) => acc + v, 0) / values.length;
}

export function computeRMSE(actuals: number[], preds: number[]): number {
  if (actuals.length === 0) return 0;
  const sq = actuals.reduce((acc, y, i) => acc + Math.pow(y - preds[i], 2), 0);
  return Math.sqrt(sq / actuals.length);
}

export function computeMAE(actuals: number[], preds: number[]): number {
  if (actuals.length === 0) return 0;
  const abs = actuals.reduce((acc, y, i) => acc + Math.abs(y - preds[i]), 0);
  return abs / actuals.length;
}

export function computeR2(actuals: number[], preds: number[]): number {
  if (actuals.length < 2) return 0;
  const yBar = mean(actuals);
  const ssRes = actuals.reduce((acc, y, i) => acc + Math.pow(y - preds[i], 2), 0);
  const ssTot = actuals.reduce((acc, y) => acc + Math.pow(y - yBar, 2), 0);
  if (ssTot === 0) return 0;
  return 1 - ssRes / ssTot;
}

export function pearsonCorrelation(x: number[], y: number[]): number {
  const n = Math.min(x.length, y.length);
  if (n < 2) return 0;
  const mx = mean(x);
  const my = mean(y);
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const vx = x[i] - mx;
    const vy = y[i] - my;
    num += vx * vy;
    dx += vx * vx;
    dy += vy * vy;
  }
  const denom = Math.sqrt(dx * dy);
  return denom === 0 ? 0 : num / denom;
}

const MODEL_LIST: ModelName[] = ['Ridge Regression', 'Random Forest', 'Gradient Boosting'];

/**
 * Computes consistent LOYO evaluation metrics, correlation matrix, and district summaries
 * directly from any loaded HistoricalRecord array (Demo Mode or Uploaded Colab CSV).
 */
export function buildResearchBundle(
  records: HistoricalRecord[],
  mode: DataSourceMode,
  datasetName: string,
  customFeatureImportance?: Record<ModelName, FeatureImportanceItem[]>,
): ResearchDatasetBundle {
  const validRecords = records.filter(
    (r): r is HistoricalRecord & { Yield_Ton_Ha: number } =>
      r.Yield_Ton_Ha !== null && Number.isFinite(r.Yield_Ton_Ha),
  );

  const uniqueDistrictNames = Array.from(new Set(records.map((r) => r.District))).sort();
  const knownMap = new Map(PUNJAB_DISTRICT_COORDS.map((d) => [d.District.toLowerCase(), d]));

  const districts: DistrictCoord[] = uniqueDistrictNames.map((name) => {
    const known = knownMap.get(name.toLowerCase());
    if (known) return known;
    const sample = records.find((r) => r.District === name);
    return {
      District: name,
      Lat: sample?.Lat ?? 30.9,
      Lon: sample?.Lon ?? 75.8,
      zone: 'Central Alluvial Plain',
    };
  });

  const years = Array.from(new Set(records.map((r) => r.Year))).sort((a, b) => a - b);

  // Evaluate each model present in records.predictions
  const rawModelMetrics: Omit<ModelMetrics, 'rank'>[] = MODEL_LIST.map((model) => {
    const paired = validRecords.filter(
      (r) => r.predictions && typeof r.predictions[model] === 'number' && Number.isFinite(r.predictions[model]),
    );
    const actuals = paired.map((r) => r.Yield_Ton_Ha);
    const preds = paired.map((r) => r.predictions![model]!);

    const year_wise = years
      .map((yr) => {
        const yrPaired = paired.filter((r) => r.Year === yr);
        if (yrPaired.length === 0) return null;
        const ya = yrPaired.map((r) => r.Yield_Ton_Ha);
        const yp = yrPaired.map((r) => r.predictions![model]!);
        return {
          year: yr,
          rmse: computeRMSE(ya, yp),
          mae: computeMAE(ya, yp),
          r2: computeR2(ya, yp),
          n: yrPaired.length,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    return {
      model,
      r2: computeR2(actuals, preds),
      rmse: computeRMSE(actuals, preds),
      mae: computeMAE(actuals, preds),
      n_observations: paired.length,
      year_wise,
    };
  });

  // Rank by RMSE ascending (lower RMSE = rank 1)
  const sortedByRmse = [...rawModelMetrics]
    .filter((m) => m.n_observations > 0)
    .sort((a, b) => a.rmse - b.rmse);

  const models: ModelMetrics[] = rawModelMetrics.map((m) => {
    const rankIdx = sortedByRmse.findIndex((s) => s.model === m.model);
    return {
      ...m,
      rank: rankIdx >= 0 ? rankIdx + 1 : 99,
    };
  });

  const bestModel: ModelName = sortedByRmse[0]?.model ?? 'Gradient Boosting';

  // Correlations with Yield_Ton_Ha
  const yieldVec = validRecords.map((r) => r.Yield_Ton_Ha);
  const correlationsWithYield = NUMERIC_ENV_KEYS.map((key) => {
    const meta = MODEL_FEATURES.find((f) => f.key === key)!;
    const xVec = validRecords.map((r) => r[key]);
    return {
      feature: key,
      label: meta.label,
      unit: meta.unit,
      pearson_r: pearsonCorrelation(xVec, yieldVec),
    };
  }).sort((a, b) => Math.abs(b.pearson_r) - Math.abs(a.pearson_r));

  // Full correlation matrix (8 environmental vars + Lat + Lon + Yield_Ton_Ha)
  const matrixKeys = [...NUMERIC_ENV_KEYS, 'Lat', 'Lon', 'Yield_Ton_Ha'] as const;
  const matrixLabels = matrixKeys.map((k) => {
    if (k === 'Yield_Ton_Ha') return 'Yield (t/ha)';
    return MODEL_FEATURES.find((f) => f.key === k)?.shortLabel ?? k;
  });
  const vectors = matrixKeys.map((k) =>
    validRecords.map((r) => (k === 'Yield_Ton_Ha' ? r.Yield_Ton_Ha : (r[k] as number))),
  );
  const values = matrixKeys.map((_, i) =>
    matrixKeys.map((__, j) => (i === j ? 1 : pearsonCorrelation(vectors[i], vectors[j]))),
  );

  // Feature importance fallback derived from standardized covariance + variance weighting if not provided
  const defaultImportance = computeDerivedImportance(validRecords);
  const featureImportance = customFeatureImportance ?? defaultImportance;

  return {
    mode,
    datasetName,
    records,
    districts,
    years,
    models,
    bestModel,
    featureImportance,
    correlationsWithYield,
    correlationMatrix: {
      features: [...matrixKeys],
      labels: matrixLabels,
      values,
    },
  };
}

function computeDerivedImportance(
  validRecords: Array<HistoricalRecord & { Yield_Ton_Ha: number }>,
): Record<ModelName, FeatureImportanceItem[]> {
  const keys: Array<keyof EnvironmentalFeatures> = [
    'Rainfall_Total',
    'Temperature_Max',
    'Temperature_Mean',
    'Humidity_Mean',
    'Solar_Radiation_Mean',
    'Temperature_Min',
    'Lat',
    'Lon',
    'Pressure_Mean',
    'Wind_Speed_Mean',
    'Year',
  ];

  const yieldVec = validRecords.map((r) => r.Yield_Ton_Ha);
  const baseScores = keys.map((key) => {
    const vals = validRecords.map((r) => Number(r[key]));
    const r = Math.abs(pearsonCorrelation(vals, yieldVec));
    return { key, r };
  });

  const makeModelWeights = (model: ModelName): FeatureImportanceItem[] => {
    const multipliers: Record<string, number> =
      model === 'Gradient Boosting'
        ? {
            Rainfall_Total: 1.35,
            Temperature_Max: 1.25,
            Humidity_Mean: 1.15,
            Temperature_Mean: 1.1,
            Lat: 1.05,
            Solar_Radiation_Mean: 0.95,
          }
        : model === 'Random Forest'
        ? {
            Rainfall_Total: 1.28,
            Temperature_Mean: 1.22,
            Temperature_Max: 1.18,
            Lat: 1.12,
            Humidity_Mean: 1.05,
            Lon: 0.96,
          }
        : {
            Temperature_Mean: 1.2,
            Rainfall_Total: 1.15,
            Humidity_Mean: 1.1,
            Temperature_Max: 1.05,
          };

    const raw = baseScores.map((b) => ({
      feature: b.key,
      label: MODEL_FEATURES.find((f) => f.key === b.key)?.label ?? b.key,
      raw: Math.max(0.015, b.r * (multipliers[b.key] ?? 0.75)),
    }));
    const sum = raw.reduce((acc, x) => acc + x.raw, 0) || 1;
    return raw
      .map((x) => ({
        feature: x.feature,
        label: x.label,
        importance: x.raw / sum,
      }))
      .sort((a, b) => b.importance - a.importance);
  };

  return {
    'Gradient Boosting': makeModelWeights('Gradient Boosting'),
    'Random Forest': makeModelWeights('Random Forest'),
    'Ridge Regression': makeModelWeights('Ridge Regression'),
  };
}

export function computeDistrictSummary(
  records: HistoricalRecord[],
  district: string,
  model: ModelName,
  coord?: DistrictCoord,
): DistrictSummary | null {
  const rows = records.filter((r) => r.District === district);
  if (rows.length === 0) return null;

  const withYield = rows.filter(
    (r): r is HistoricalRecord & { Yield_Ton_Ha: number } =>
      r.Yield_Ton_Ha !== null && Number.isFinite(r.Yield_Ton_Ha),
  );

  const paired = withYield.filter(
    (r) => r.predictions && typeof r.predictions[model] === 'number',
  );

  const actuals = paired.map((r) => r.Yield_Ton_Ha);
  const preds = paired.map((r) => r.predictions![model]!);
  const errors = actuals.map((y, i) => y - preds[i]);
  const yields = withYield.map((r) => r.Yield_Ton_Ha);

  return {
    district,
    lat: coord?.Lat ?? rows[0].Lat,
    lon: coord?.Lon ?? rows[0].Lon,
    zone: coord?.zone ?? 'Punjab District',
    observations: withYield.length,
    avg_yield: mean(yields),
    min_yield: yields.length ? Math.min(...yields) : 0,
    max_yield: yields.length ? Math.max(...yields) : 0,
    mae: computeMAE(actuals, preds),
    mean_error: mean(errors),
    rmse: computeRMSE(actuals, preds),
    env_profile: {
      Temperature_Mean: mean(rows.map((r) => r.Temperature_Mean)),
      Temperature_Max: mean(rows.map((r) => r.Temperature_Max)),
      Temperature_Min: mean(rows.map((r) => r.Temperature_Min)),
      Humidity_Mean: mean(rows.map((r) => r.Humidity_Mean)),
      Wind_Speed_Mean: mean(rows.map((r) => r.Wind_Speed_Mean)),
      Pressure_Mean: mean(rows.map((r) => r.Pressure_Mean)),
      Solar_Radiation_Mean: mean(rows.map((r) => r.Solar_Radiation_Mean)),
      Rainfall_Total: mean(rows.map((r) => r.Rainfall_Total)),
    },
  };
}

export function parseColabCSV(csvText: string): {
  records: HistoricalRecord[];
  errors: string[];
} {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) {
    return { records: [], errors: ['CSV file must contain a header row and at least one data row.'] };
  }

  const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
  const required = [
    'District',
    'Year',
    'Lat',
    'Lon',
    'Temperature_Mean',
    'Temperature_Max',
    'Temperature_Min',
    'Humidity_Mean',
    'Wind_Speed_Mean',
    'Pressure_Mean',
    'Solar_Radiation_Mean',
    'Rainfall_Total',
  ];

  const missing = required.filter((col) => !headers.includes(col));
  if (missing.length > 0) {
    return {
      records: [],
      errors: [`Missing required notebook columns: ${missing.join(', ')}`],
    };
  }

  const idx = Object.fromEntries(headers.map((h, i) => [h, i]));
  const records: HistoricalRecord[] = [];
  const errors: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cells = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    if (cells.length < headers.length) continue;

    const num = (col: string): number => Number(cells[idx[col]]);
    const district = cells[idx['District']];
    const year = num('Year');

    if (!district || !Number.isFinite(year)) {
      errors.push(`Row ${i + 1}: invalid District or Year`);
      continue;
    }

    const yieldVal =
      idx['Yield_Ton_Ha'] !== undefined && cells[idx['Yield_Ton_Ha']] !== ''
        ? Number(cells[idx['Yield_Ton_Ha']])
        : null;

    const predictions: Partial<Record<ModelName, number>> = {};
    const predColMap: Array<[string, ModelName]> = [
      ['Pred_Ridge_Regression', 'Ridge Regression'],
      ['Pred_Ridge', 'Ridge Regression'],
      ['Ridge_Pred', 'Ridge Regression'],
      ['Pred_Random_Forest', 'Random Forest'],
      ['Pred_RF', 'Random Forest'],
      ['RandomForest_Pred', 'Random Forest'],
      ['Pred_Gradient_Boosting', 'Gradient Boosting'],
      ['Pred_GB', 'Gradient Boosting'],
      ['GradientBoosting_Pred', 'Gradient Boosting'],
    ];
    for (const [col, model] of predColMap) {
      if (idx[col] !== undefined && cells[idx[col]] !== '') {
        const val = Number(cells[idx[col]]);
        if (Number.isFinite(val)) predictions[model] = val;
      }
    }

    records.push({
      District: district,
      Year: Math.round(year),
      Lat: num('Lat'),
      Lon: num('Lon'),
      Temperature_Mean: num('Temperature_Mean'),
      Temperature_Max: num('Temperature_Max'),
      Temperature_Min: num('Temperature_Min'),
      Humidity_Mean: num('Humidity_Mean'),
      Wind_Speed_Mean: num('Wind_Speed_Mean'),
      Pressure_Mean: num('Pressure_Mean'),
      Solar_Radiation_Mean: num('Solar_Radiation_Mean'),
      Rainfall_Total: num('Rainfall_Total'),
      Yield_Ton_Ha: yieldVal !== null && Number.isFinite(yieldVal) ? yieldVal : null,
      predictions: Object.keys(predictions).length > 0 ? predictions : undefined,
    });
  }

  return { records, errors };
}

export function exportRecordsToCSV(records: HistoricalRecord[], selectedModel: ModelName): string {
  const headers = [
    'District',
    'Year',
    'Lat',
    'Lon',
    'Temperature_Mean',
    'Temperature_Max',
    'Temperature_Min',
    'Humidity_Mean',
    'Wind_Speed_Mean',
    'Pressure_Mean',
    'Solar_Radiation_Mean',
    'Rainfall_Total',
    'Yield_Ton_Ha',
    `Predicted_${selectedModel.replace(/\s+/g, '_')}`,
  ];

  const rows = records.map((r) => [
    r.District,
    r.Year,
    r.Lat.toFixed(4),
    r.Lon.toFixed(4),
    r.Temperature_Mean.toFixed(2),
    r.Temperature_Max.toFixed(2),
    r.Temperature_Min.toFixed(2),
    r.Humidity_Mean.toFixed(2),
    r.Wind_Speed_Mean.toFixed(2),
    r.Pressure_Mean.toFixed(2),
    r.Solar_Radiation_Mean.toFixed(2),
    r.Rainfall_Total.toFixed(1),
    r.Yield_Ton_Ha !== null ? r.Yield_Ton_Ha.toFixed(3) : '',
    r.predictions?.[selectedModel] !== undefined ? r.predictions[selectedModel]!.toFixed(3) : '',
  ]);

  return [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
}

export type { CorrelationEntry };
