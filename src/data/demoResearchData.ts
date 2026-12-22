import {
  EnvironmentalFeatures,
  HistoricalRecord,
  ModelName,
  ResearchDatasetBundle,
} from '../types/agriculture';
import { PUNJAB_DISTRICT_COORDS } from './punjabDistricts';
import { buildResearchBundle } from '../utils/statistics';

/**
 * Deterministic PRNG so Demo Mode values remain reproducible across reloads.
 */
function seededNoise(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function normalApprox(seed: number, std: number): number {
  const u1 = Math.max(1e-6, seededNoise(seed));
  const u2 = seededNoise(seed + 17.31);
  const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  return z * std;
}

const DEMO_YEARS = [2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022];

/**
 * Computes realistic Punjab Kharif (June-October) agro-climatic baseline yield
 * used ONLY in clearly labelled Demo Mode when no Colab backend/CSV is attached.
 */
function demoAgronomicResponse(f: EnvironmentalFeatures): number {
  // Kandi & northern sub-mountainous districts (higher Lat, higher Rainfall) typically support strong Kharif maize
  const latFactor = (f.Lat - 30.8) * 0.42;
  const rainOpt = -0.0000038 * Math.pow(f.Rainfall_Total - 680, 2) + 0.72;
  const tempOpt = -0.048 * Math.pow(f.Temperature_Mean - 29.4, 2) + 0.55;
  const heatStress = f.Temperature_Max > 37.5 ? -0.19 * (f.Temperature_Max - 37.5) : 0;
  const humidityEffect = 0.016 * (f.Humidity_Mean - 62);
  const solarEffect = 0.075 * (f.Solar_Radiation_Mean - 18.8);
  const windPenalty = f.Wind_Speed_Mean > 3.2 ? -0.08 * (f.Wind_Speed_Mean - 3.2) : 0;
  const yearTrend = (f.Year - 2012) * 0.042; // gradual cultivar/agronomic adoption

  const districtBonusMap: Record<string, number> = {
    Hoshiarpur: 0.46,
    'SBS Nagar': 0.38,
    Rupnagar: 0.34,
    Jalandhar: 0.28,
    Kapurthala: 0.22,
    Ludhiana: 0.24,
    Pathankot: 0.19,
    Gurdaspur: 0.16,
    'SAS Nagar': 0.14,
    Patiala: 0.11,
    'Fatehgarh Sahib': 0.13,
    Amritsar: 0.08,
    'Tarn Taran': 0.04,
    Sangrur: -0.05,
    Moga: 0.02,
    Barnala: -0.1,
    Ferozepur: -0.14,
    Faridkot: -0.19,
    Bathinda: -0.28,
    Mansa: -0.32,
  };

  const base =
    2.95 +
    latFactor +
    rainOpt +
    tempOpt +
    heatStress +
    humidityEffect +
    solarEffect +
    windPenalty +
    yearTrend +
    (districtBonusMap[f.District] ?? 0);

  return Math.max(1.65, Math.min(5.25, Number(base.toFixed(3))));
}

function generateDemoRecords(): HistoricalRecord[] {
  const records: HistoricalRecord[] = [];

  PUNJAB_DISTRICT_COORDS.forEach((d, dIdx) => {
    const isKandi = d.zone === 'Sub-Mountainous (Kandi)';
    const isSW = d.zone === 'South-Western Plain';

    DEMO_YEARS.forEach((yr, yIdx) => {
      const seed = (dIdx + 1) * 100 + yIdx * 13;
      const yearAnomaly = Math.sin(yr * 1.45) * 0.55; // monsoon / heat oscillation

      const tempMean =
        (isKandi ? 28.4 : isSW ? 31.3 : 29.9) +
        yearAnomaly * 0.55 +
        normalApprox(seed + 1, 0.42);
      const tempMax = tempMean + (isSW ? 6.9 : 5.6) + normalApprox(seed + 2, 0.45);
      const tempMin = tempMean - (isKandi ? 5.9 : 5.4) + normalApprox(seed + 3, 0.38);

      const rainBase = isKandi ? 820 : isSW ? 345 : 550;
      const rainfall = Math.max(
        180,
        rainBase - yearAnomaly * 115 + normalApprox(seed + 4, isKandi ? 95 : 70),
      );

      const humidity = Math.min(
        86,
        Math.max(
          42,
          (isKandi ? 69 : isSW ? 53 : 62) - yearAnomaly * 3.8 + normalApprox(seed + 5, 2.8),
        ),
      );

      const wind = Math.max(
        1.2,
        (isSW ? 2.95 : isKandi ? 1.95 : 2.35) + normalApprox(seed + 6, 0.25),
      );
      const pressure =
        (isKandi ? 97.6 : 99.1) + normalApprox(seed + 7, 0.14);
      const solar =
        (isSW ? 20.6 : isKandi ? 18.4 : 19.5) + yearAnomaly * 0.45 + normalApprox(seed + 8, 0.52);

      const features: EnvironmentalFeatures = {
        District: d.District,
        Year: yr,
        Lat: d.Lat,
        Lon: d.Lon,
        Temperature_Mean: Number(tempMean.toFixed(2)),
        Temperature_Max: Number(tempMax.toFixed(2)),
        Temperature_Min: Number(tempMin.toFixed(2)),
        Humidity_Mean: Number(humidity.toFixed(2)),
        Wind_Speed_Mean: Number(wind.toFixed(2)),
        Pressure_Mean: Number(pressure.toFixed(2)),
        Solar_Radiation_Mean: Number(solar.toFixed(2)),
        Rainfall_Total: Number(rainfall.toFixed(1)),
      };

      const trueSignal = demoAgronomicResponse(features);
      const actualYield = Number(
        Math.max(1.5, trueSignal + normalApprox(seed + 9, 0.14)).toFixed(3),
      );

      // Simulate LOYO out-of-fold predictions for the 3 notebook models
      // Gradient Boosting achieves lowest LOYO RMSE, followed by Random Forest, then Ridge Regression
      const gbPred = Number((trueSignal + normalApprox(seed + 21, 0.145)).toFixed(3));
      const rfPred = Number((trueSignal + normalApprox(seed + 33, 0.195)).toFixed(3));
      const ridgePred = Number(
        (
          2.85 +
          (d.Lat - 30.8) * 0.36 +
          (rainfall - 550) * 0.0012 -
          (tempMax - 35.5) * 0.09 +
          (yr - 2012) * 0.04 +
          normalApprox(seed + 45, 0.25)
        ).toFixed(3),
      );

      records.push({
        ...features,
        Yield_Ton_Ha: actualYield,
        predictions: {
          'Gradient Boosting': gbPred,
          'Random Forest': rfPred,
          'Ridge Regression': ridgePred,
        },
      });
    });
  });

  return records;
}

let cachedDemoBundle: ResearchDatasetBundle | null = null;

export function getDemoResearchBundle(): ResearchDatasetBundle {
  if (!cachedDemoBundle) {
    const records = generateDemoRecords();
    cachedDemoBundle = buildResearchBundle(
      records,
      'demo',
      'Demo Sample — Punjab Kharif Maize (2012–2022, 20 Districts)',
    );
  }
  return cachedDemoBundle;
}

/**
 * Generates a deterministic Demo Mode prediction for user-submitted environmental inputs.
 * Clearly tagged as Demo Mode in the response.
 */
export function predictInDemoMode(
  features: EnvironmentalFeatures,
  modelName: ModelName,
  bundle: ResearchDatasetBundle,
): {
  predictedYield: number;
  historicalActual: number | null;
} {
  const signal = demoAgronomicResponse(features);

  let predictedYield = signal;
  if (modelName === 'Random Forest') {
    predictedYield = signal * 0.985 + 0.045;
  } else if (modelName === 'Ridge Regression') {
    predictedYield =
      2.85 +
      (features.Lat - 30.8) * 0.36 +
      (features.Rainfall_Total - 550) * 0.0012 -
      (features.Temperature_Max - 35.5) * 0.09 +
      (features.Year - 2012) * 0.04;
  }

  const matched = bundle.records.find(
    (r) =>
      r.District.toLowerCase() === features.District.toLowerCase() && r.Year === features.Year,
  );

  return {
    predictedYield: Number(Math.max(0.8, predictedYield).toFixed(3)),
    historicalActual: matched?.Yield_Ton_Ha ?? null,
  };
}
