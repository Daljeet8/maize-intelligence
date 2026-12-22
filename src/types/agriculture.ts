export type ModelName = 'Ridge Regression' | 'Random Forest' | 'Gradient Boosting';

export type NavSection =
  | 'overview'
  | 'predict'
  | 'districts'
  | 'environment'
  | 'performance'
  | 'diagnostics'
  | 'explorer'
  | 'risk'
  | 'about';

export type DataSourceMode = 'demo' | 'uploaded' | 'backend';

export interface DistrictCoord {
  District: string;
  Lat: number;
  Lon: number;
  zone: 'Sub-Mountainous (Kandi)' | 'Central Alluvial Plain' | 'South-Western Plain';
}

export interface EnvironmentalFeatures {
  Temperature_Mean: number;
  Temperature_Max: number;
  Temperature_Min: number;
  Humidity_Mean: number;
  Wind_Speed_Mean: number;
  Pressure_Mean: number;
  Solar_Radiation_Mean: number;
  Rainfall_Total: number;
  Lat: number;
  Lon: number;
  Year: number;
  District: string;
}

export interface FeatureMetadata {
  key: keyof EnvironmentalFeatures;
  label: string;
  unit: string;
  shortLabel: string;
  description: string;
  min: number;
  max: number;
  step: number;
  isNumeric: boolean;
}

export interface HistoricalRecord extends EnvironmentalFeatures {
  Yield_Ton_Ha: number | null;
  predictions?: Partial<Record<ModelName, number>>;
}

export interface PredictionRequest extends EnvironmentalFeatures {
  model_name: ModelName;
}

export interface PredictionResponse {
  predicted_yield: number;
  unit: 't/ha';
  model_used: ModelName;
  district: string;
  year: number;
  inputs: EnvironmentalFeatures;
  historical_actual_yield: number | null;
  difference: number | null;
  source_mode: DataSourceMode;
  message: string;
}

export interface ModelMetrics {
  model: ModelName;
  r2: number;
  rmse: number;
  mae: number;
  n_observations: number;
  rank: number;
  year_wise: Array<{
    year: number;
    rmse: number;
    mae: number;
    r2: number;
    n: number;
  }>;
}

export interface FeatureImportanceItem {
  feature: string;
  label: string;
  importance: number;
  std?: number;
}

export interface CorrelationEntry {
  featureA: string;
  featureB: string;
  r: number;
}

export interface DistrictSummary {
  district: string;
  lat: number;
  lon: number;
  zone: string;
  observations: number;
  avg_yield: number;
  min_yield: number;
  max_yield: number;
  mae: number;
  mean_error: number;
  rmse: number;
  env_profile: {
    Temperature_Mean: number;
    Temperature_Max: number;
    Temperature_Min: number;
    Humidity_Mean: number;
    Wind_Speed_Mean: number;
    Pressure_Mean: number;
    Solar_Radiation_Mean: number;
    Rainfall_Total: number;
  };
}

export interface ResearchDatasetBundle {
  mode: DataSourceMode;
  datasetName: string;
  records: HistoricalRecord[];
  districts: DistrictCoord[];
  years: number[];
  models: ModelMetrics[];
  bestModel: ModelName;
  featureImportance: Record<ModelName, FeatureImportanceItem[]>;
  correlationsWithYield: Array<{
    feature: string;
    label: string;
    unit: string;
    pearson_r: number;
  }>;
  correlationMatrix: {
    features: string[];
    labels: string[];
    values: number[][];
  };
}
