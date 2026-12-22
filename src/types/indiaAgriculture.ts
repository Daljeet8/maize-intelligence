export const MODEL_FEATURES = [
  'T2M_Mean',
  'T2M_Max_Mean',
  'T2M_Min_Mean',
  'T2M_Max_Season_Max',
  'T2M_Min_Season_Min',
  'Dewpoint_Mean',
  'Humidity_Mean',
  'Rainfall_Total',
  'Rainfall_Daily_Mean',
  'Wind2m_Mean',
  'Wind10m_Mean',
  'Solar_Radiation_Mean',
  'Pressure_Mean',
] as const;

export type WeatherFeature = (typeof MODEL_FEATURES)[number];
export type WorkspaceSection =
  | 'dashboard'
  | 'map'
  | 'district'
  | 'prediction'
  | 'environment'
  | 'performance'
  | 'history'
  | 'about';

export type PredictionInputs = Record<WeatherFeature, number>;

export interface IndiaRecord extends PredictionInputs {
  State: string;
  District: string;
  Year: number;
  Agricultural_Year: string;
  Area_ha: number;
  Production_tonnes: number;
  Reported_Yield_t_ha: number;
  Valid_Area_Production: boolean;
  Yield_t_ha: number;
  Predicted_Yield_t_ha: number | null;
  Residual_t_ha: number | null;
  Fold: number | null;
}

export interface IndiaOverview {
  dataset_name: string;
  project_name: string;
  crop: string;
  total_states: number;
  total_districts: number;
  total_observations: number;
  year_min: number;
  year_max: number;
  study_period: string;
  target_variable: string;
  target_unit: string;
  validation_method: string;
  states: string[];
  geographical_map_available: boolean;
}

export interface ModelEvaluation {
  model: string;
  r2: number;
  rmse: number;
  mae: number;
  n_observations: number;
  rank: number;
}

export interface ModelPerformance {
  models: ModelEvaluation[];
  best_model: string | null;
  evaluation_protocol: string;
  chronological_validation_available: boolean;
}

export interface IndiaDataBundle {
  overview: IndiaOverview;
  records: IndiaRecord[];
  performance: ModelPerformance;
  future: FutureProjectionBundle;
  futureEnvironment: FutureEnvironmentBundle;
}

export interface FutureEnvironmentRecord extends PredictionInputs {
  State: string;
  District: string;
  Year: number;
  Agricultural_Year: string;
  Estimate_Type: string;
}

export interface FutureEnvironmentBundle {
  metadata: Record<string, unknown>;
  features: FutureEnvironmentRecord[];
}

export interface FutureProjection {
  State: string;
  District: string;
  Year: number;
  Agricultural_Year: string;
  Output_Type: string;
  Baseline_Predicted_Yield_t_ha: number;
  Dry_Scenario_Predicted_Yield_t_ha: number;
  Wet_Scenario_Predicted_Yield_t_ha: number;
  Unit: 't/ha';
  Model_Used: string;
  Actual_Yield_Available: boolean;
  Accuracy_Metrics_Available: boolean;
  Training_Data_Cutoff: number;
}

export interface FutureProjectionBundle {
  metadata: Record<string, unknown>;
  projections: FutureProjection[];
}

export interface PredictionResult {
  state: string;
  district: string;
  agricultural_year: string;
  predicted_yield: number;
  actual_yield: number;
  difference: number;
  unit: 't/ha';
  model_used: string;
  inputs: Record<string, string | number>;
  message: string;
}

export interface YieldScenario {
  values: PredictionInputs;
  predictedYield: number;
  actualYield: number | null;
  residual: number | null;
  state: string;
  district: string;
  agriculturalYear: string;
  modelUsed: string;
  source: 'historical-manual' | 'future-estimate';
}
