import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RotateCcw,
  SlidersHorizontal,
  Sprout,
} from 'lucide-react';
import {
  EnvironmentalFeatures,
  ModelName,
  PredictionResponse,
  ResearchDatasetBundle,
} from '../types/agriculture';
import { MODEL_FEATURES, NUMERIC_ENV_KEYS } from '../data/punjabDistricts';
import { submitYieldPrediction } from '../services/api';
import { mean } from '../utils/statistics';
import { InfoTooltip, SectionCard } from '../components/ui/CommonUI';

interface YieldPredictionViewProps {
  bundle: ResearchDatasetBundle;
  selectedDistrict: string;
  onSelectDistrict: (district: string) => void;
  selectedModel: ModelName;
  onSelectModel: (model: ModelName) => void;
  backendUrl: string;
}

export const YieldPredictionView: React.FC<YieldPredictionViewProps> = ({
  bundle,
  selectedDistrict,
  onSelectDistrict,
  selectedModel,
  onSelectModel,
  backendUrl,
}) => {
  const districtCoord = useMemo(
    () =>
      bundle.districts.find((d) => d.District === selectedDistrict) ?? bundle.districts[0],
    [bundle.districts, selectedDistrict],
  );

  const districtRecords = useMemo(
    () => bundle.records.filter((r) => r.District === (districtCoord?.District ?? selectedDistrict)),
    [bundle.records, districtCoord, selectedDistrict],
  );

  const districtNormals = useMemo(() => {
    const src = districtRecords.length > 0 ? districtRecords : bundle.records;
    return {
      Temperature_Mean: Number(mean(src.map((r) => r.Temperature_Mean)).toFixed(2)),
      Temperature_Max: Number(mean(src.map((r) => r.Temperature_Max)).toFixed(2)),
      Temperature_Min: Number(mean(src.map((r) => r.Temperature_Min)).toFixed(2)),
      Humidity_Mean: Number(mean(src.map((r) => r.Humidity_Mean)).toFixed(2)),
      Wind_Speed_Mean: Number(mean(src.map((r) => r.Wind_Speed_Mean)).toFixed(2)),
      Pressure_Mean: Number(mean(src.map((r) => r.Pressure_Mean)).toFixed(2)),
      Solar_Radiation_Mean: Number(mean(src.map((r) => r.Solar_Radiation_Mean)).toFixed(2)),
      Rainfall_Total: Number(mean(src.map((r) => r.Rainfall_Total)).toFixed(1)),
    };
  }, [districtRecords, bundle.records]);

  const latestYear = bundle.years[bundle.years.length - 1] ?? 2022;

  const [formState, setFormState] = useState<EnvironmentalFeatures>(() => ({
    District: districtCoord?.District ?? selectedDistrict,
    Year: latestYear,
    Lat: districtCoord?.Lat ?? 31.5143,
    Lon: districtCoord?.Lon ?? 75.9115,
    ...districtNormals,
  }));

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<PredictionResponse | null>(null);

  // Sync District and reference coordinates when topbar/dropdown district changes
  useEffect(() => {
    if (!districtCoord) return;
    setFormState((prev) => ({
      ...prev,
      District: districtCoord.District,
      Lat: districtCoord.Lat,
      Lon: districtCoord.Lon,
    }));
  }, [districtCoord]);

  const handleLoadDistrictYear = (yearVal: number) => {
    const match = districtRecords.find((r) => r.Year === yearVal);
    if (match) {
      setFormState({
        District: match.District,
        Year: match.Year,
        Lat: match.Lat,
        Lon: match.Lon,
        Temperature_Mean: match.Temperature_Mean,
        Temperature_Max: match.Temperature_Max,
        Temperature_Min: match.Temperature_Min,
        Humidity_Mean: match.Humidity_Mean,
        Wind_Speed_Mean: match.Wind_Speed_Mean,
        Pressure_Mean: match.Pressure_Mean,
        Solar_Radiation_Mean: match.Solar_Radiation_Mean,
        Rainfall_Total: match.Rainfall_Total,
      });
      setErrorMsg(null);
    }
  };

  const handleResetNormals = () => {
    if (!districtCoord) return;
    setFormState({
      District: districtCoord.District,
      Year: latestYear,
      Lat: districtCoord.Lat,
      Lon: districtCoord.Lon,
      ...districtNormals,
    });
    setErrorMsg(null);
  };

  const handleNumericChange = (key: keyof EnvironmentalFeatures, raw: string) => {
    const parsed = raw === '' ? NaN : Number(raw);
    setFormState((prev) => ({
      ...prev,
      [key]: parsed,
    }));
  };

  const handlePredict = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const response = await submitYieldPrediction(
        {
          ...formState,
          model_name: selectedModel,
        },
        bundle,
        backendUrl,
      );
      setResult(response);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Prediction failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const envFeatureMeta = MODEL_FEATURES.filter((f) =>
    (NUMERIC_ENV_KEYS as readonly string[]).includes(f.key),
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold text-[#18221C]">
            Maize Yield Prediction
          </h2>
          <p className="text-sm text-[#4F5D54] mt-1">
            Enter Kharif season (June–October) NASA POWER environmental parameters using the exact 12-feature pipeline schema.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="load-preset-year" className="text-xs text-[#4F5D54] whitespace-nowrap">
            Load Historical Season:
          </label>
          <select
            id="load-preset-year"
            defaultValue=""
            onChange={(e) => {
              const yr = Number(e.target.value);
              if (yr) handleLoadDistrictYear(yr);
            }}
            className="h-9 rounded-lg border border-[#CFD8CB] bg-white px-2.5 text-xs text-[#18221C] focus:outline-none focus:ring-2 focus:ring-[#14452F]"
          >
            <option value="">Select recorded year…</option>
            {districtRecords.map((r) => (
              <option key={r.Year} value={r.Year}>
                {r.District} · {r.Year} {r.Yield_Ton_Ha !== null ? `(${r.Yield_Ton_Ha.toFixed(2)} t/ha)` : ''}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleResetNormals}
            className="h-9 px-3 rounded-lg border border-[#CFD8CB] bg-white hover:bg-[#EEF1EC] text-xs font-medium text-[#304237] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>District Average</span>
          </button>
        </div>
      </div>

      {/* Main Two-Column Prediction Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* A. Prediction Input Panel */}
        <form onSubmit={handlePredict} className="xl:col-span-7 space-y-5">
          <SectionCard
            title="Location & Model Configuration"
            subtitle="Coordinates populate automatically from the district's NASA POWER reference station."
            tooltip="The trained ML pipeline requires exact District, Year, Lat, and Lon alongside the 8 meteorological variables."
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="pred-district" className="block text-xs font-medium text-[#304237] mb-1.5">
                  District <span className="text-[#707E75] font-mono">(District)</span>
                </label>
                <select
                  id="pred-district"
                  value={formState.District}
                  onChange={(e) => onSelectDistrict(e.target.value)}
                  className="w-full h-10 rounded-lg border border-[#CFD8CB] bg-white px-3 text-sm text-[#18221C] focus:outline-none focus:ring-2 focus:ring-[#14452F]"
                >
                  {bundle.districts.map((d) => (
                    <option key={d.District} value={d.District}>
                      {d.District}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="pred-year" className="block text-xs font-medium text-[#304237] mb-1.5">
                  Year <span className="text-[#707E75] font-mono">(Year)</span>
                </label>
                <input
                  id="pred-year"
                  type="number"
                  min={1990}
                  max={2040}
                  step={1}
                  required
                  value={Number.isFinite(formState.Year) ? formState.Year : ''}
                  onChange={(e) => handleNumericChange('Year', e.target.value)}
                  className="w-full h-10 rounded-lg border border-[#CFD8CB] bg-white px-3 text-sm font-mono tabular-nums text-[#18221C] focus:outline-none focus:ring-2 focus:ring-[#14452F]"
                />
              </div>

              <div>
                <label htmlFor="pred-model" className="block text-xs font-medium text-[#304237] mb-1.5">
                  ML Model
                  <InfoTooltip text="Select among the three models evaluated via Leave-One-Year-Out (LOYO) cross-validation." />
                </label>
                <select
                  id="pred-model"
                  value={selectedModel}
                  onChange={(e) => onSelectModel(e.target.value as ModelName)}
                  className="w-full h-10 rounded-lg border border-[#CFD8CB] bg-white px-3 text-sm text-[#18221C] focus:outline-none focus:ring-2 focus:ring-[#14452F]"
                >
                  {bundle.models.map((m) => (
                    <option key={m.model} value={m.model}>
                      {m.model} {m.model === bundle.bestModel ? '(Best)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="pred-lat" className="block text-xs font-medium text-[#304237] mb-1.5">
                  Latitude (°N) <span className="text-[#707E75] font-mono">(Lat)</span>
                </label>
                <input
                  id="pred-lat"
                  type="number"
                  step={0.0001}
                  required
                  value={Number.isFinite(formState.Lat) ? formState.Lat : ''}
                  onChange={(e) => handleNumericChange('Lat', e.target.value)}
                  className="w-full h-10 rounded-lg border border-[#CFD8CB] bg-[#FAFBF9] px-3 text-sm font-mono tabular-nums text-[#18221C] focus:outline-none focus:ring-2 focus:ring-[#14452F]"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="pred-lon" className="block text-xs font-medium text-[#304237] mb-1.5">
                  Longitude (°E) <span className="text-[#707E75] font-mono">(Lon)</span>
                </label>
                <input
                  id="pred-lon"
                  type="number"
                  step={0.0001}
                  required
                  value={Number.isFinite(formState.Lon) ? formState.Lon : ''}
                  onChange={(e) => handleNumericChange('Lon', e.target.value)}
                  className="w-full h-10 rounded-lg border border-[#CFD8CB] bg-[#FAFBF9] px-3 text-sm font-mono tabular-nums text-[#18221C] focus:outline-none focus:ring-2 focus:ring-[#14452F]"
                />
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title="Environmental Parameters (June–October Kharif Season)"
            subtitle="Exact meteorological inputs aggregated from daily NASA POWER observations."
            action={
              <span className="inline-flex items-center gap-1.5 text-xs text-[#707E75]">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>8 weather features</span>
              </span>
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {envFeatureMeta.map((feat) => {
                const val = formState[feat.key] as number;
                return (
                  <div key={feat.key}>
                    <label
                      htmlFor={`feat-${feat.key}`}
                      className="flex items-center justify-between text-xs font-medium text-[#304237] mb-1.5"
                    >
                      <span>
                        {feat.label}
                        <InfoTooltip text={`${feat.description} Notebook feature: ${feat.key}`} />
                      </span>
                      <span className="text-[#707E75] font-mono">{feat.unit}</span>
                    </label>
                    <input
                      id={`feat-${feat.key}`}
                      type="number"
                      min={feat.min}
                      max={feat.max}
                      step={feat.step}
                      required
                      value={Number.isFinite(val) ? val : ''}
                      onChange={(e) => handleNumericChange(feat.key, e.target.value)}
                      className="w-full h-10 rounded-lg border border-[#CFD8CB] bg-white px-3 text-sm font-mono tabular-nums text-[#18221C] focus:outline-none focus:ring-2 focus:ring-[#14452F]"
                    />
                    <p className="mt-1 text-[11px] text-[#707E75] font-mono">
                      {feat.key} · District mean:{' '}
                      {districtNormals[feat.key as keyof typeof districtNormals]} {feat.unit}
                    </p>
                  </div>
                );
              })}
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mt-4 rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800 flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="mt-5 pt-4 border-t border-[#EEF1EC] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className="text-xs text-[#4F5D54]">
                Target variable: <code className="font-mono text-[#18221C]">Yield_Ton_Ha</code> (t/ha)
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="h-11 px-6 rounded-lg bg-[#14452F] hover:bg-[#0F3524] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Running Model Inference…</span>
                  </>
                ) : (
                  <>
                    <Sprout className="w-4 h-4" />
                    <span>Predict Maize Yield</span>
                  </>
                )}
              </button>
            </div>
          </SectionCard>
        </form>

        {/* C. Prediction Results Panel */}
        <div className="xl:col-span-5 space-y-5">
          {result ? (
            <>
              <div className="rounded-xl bg-[#14452F] text-white p-6 border border-[#14452F]">
                <div className="flex items-center justify-between gap-2 text-xs text-white/80">
                  <span>Predicted Maize Yield</span>
                  <span className="font-mono">
                    {result.source_mode === 'backend' ? 'Live FastAPI Pipeline' : 'Demo Preview Mode'}
                  </span>
                </div>

                <div className="mt-3 flex items-baseline gap-2.5">
                  <span className="text-4xl sm:text-5xl font-semibold tracking-tight font-mono tabular-nums">
                    {result.predicted_yield.toFixed(2)}
                  </span>
                  <span className="text-lg font-medium text-white/85">t/ha</span>
                </div>

                <div className="mt-4 pt-4 border-t border-white/15 grid grid-cols-3 gap-3 text-xs">
                  <div>
                    <p className="text-white/70">District</p>
                    <p className="font-semibold mt-0.5 truncate">{result.district}</p>
                  </div>
                  <div>
                    <p className="text-white/70">Year</p>
                    <p className="font-semibold font-mono tabular-nums mt-0.5">{result.year}</p>
                  </div>
                  <div>
                    <p className="text-white/70">Model Used</p>
                    <p className="font-semibold mt-0.5 truncate">{result.model_used}</p>
                  </div>
                </div>

                <div className="mt-4 rounded-lg bg-white/10 px-3 py-2 text-xs text-white/90 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{result.message}</span>
                </div>
              </div>

              {/* Historical Actual vs Predicted Comparison */}
              <SectionCard
                title="Historical Actual vs Predicted Comparison"
                subtitle={`Checking recorded Yield_Ton_Ha for ${result.district} in ${result.year}.`}
              >
                {result.historical_actual_yield !== null ? (
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-lg bg-[#FAFBF9] border border-[#E5EAE2] p-3">
                      <p className="text-[11px] text-[#4F5D54]">Historical Actual</p>
                      <p className="text-lg font-semibold font-mono tabular-nums text-[#18221C] mt-1">
                        {result.historical_actual_yield.toFixed(2)} <span className="text-xs font-normal">t/ha</span>
                      </p>
                    </div>
                    <div className="rounded-lg bg-[#FAFBF9] border border-[#E5EAE2] p-3">
                      <p className="text-[11px] text-[#4F5D54]">Model Predicted</p>
                      <p className="text-lg font-semibold font-mono tabular-nums text-[#14452F] mt-1">
                        {result.predicted_yield.toFixed(2)} <span className="text-xs font-normal">t/ha</span>
                      </p>
                    </div>
                    <div className="rounded-lg bg-[#FAFBF9] border border-[#E5EAE2] p-3">
                      <p className="text-[11px] text-[#4F5D54]">Difference (Pred − Act)</p>
                      <p
                        className={`text-lg font-semibold font-mono tabular-nums mt-1 ${
                          Math.abs(result.difference ?? 0) > 0.35
                            ? 'text-[#B45309]'
                            : 'text-[#14452F]'
                        }`}
                      >
                        {(result.difference ?? 0) >= 0 ? '+' : ''}
                        {(result.difference ?? 0).toFixed(2)}{' '}
                        <span className="text-xs font-normal">t/ha</span>
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[#4F5D54] leading-relaxed bg-[#FAFBF9] border border-[#E5EAE2] rounded-lg p-3.5">
                    Historical actual yield comparison is unavailable for{' '}
                    <strong className="text-[#18221C]">
                      {result.district} ({result.year})
                    </strong>{' '}
                    in the currently loaded dataset.
                  </p>
                )}
              </SectionCard>

              {/* Input Summary & Environmental Context */}
              <SectionCard
                title="Input Summary vs District Normal"
                subtitle={`Submitted Kharif conditions compared against ${result.district}'s multi-year seasonal mean.`}
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-[#E5EAE2] text-[#707E75]">
                        <th className="py-2 text-left font-medium">Parameter</th>
                        <th className="py-2 text-right font-medium">Submitted</th>
                        <th className="py-2 text-right font-medium">District Mean</th>
                        <th className="py-2 text-right font-medium">Departure</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF1EC]">
                      {envFeatureMeta.map((feat) => {
                        const sub = result.inputs[feat.key] as number;
                        const norm =
                          districtNormals[feat.key as keyof typeof districtNormals];
                        const diff = sub - norm;
                        return (
                          <tr key={feat.key}>
                            <td className="py-2 text-[#18221C] font-medium">{feat.label}</td>
                            <td className="py-2 text-right font-mono tabular-nums text-[#18221C]">
                              {sub.toFixed(feat.key === 'Rainfall_Total' ? 1 : 2)} {feat.unit}
                            </td>
                            <td className="py-2 text-right font-mono tabular-nums text-[#707E75]">
                              {norm.toFixed(feat.key === 'Rainfall_Total' ? 1 : 2)} {feat.unit}
                            </td>
                            <td
                              className={`py-2 text-right font-mono tabular-nums ${
                                Math.abs(diff) < 0.01
                                  ? 'text-[#707E75]'
                                  : diff > 0
                                  ? 'text-[#14452F]'
                                  : 'text-[#B45309]'
                              }`}
                            >
                              {diff >= 0 ? '+' : ''}
                              {diff.toFixed(feat.key === 'Rainfall_Total' ? 1 : 2)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </SectionCard>
            </>
          ) : (
            <SectionCard
              title="Prediction Output"
              subtitle="Results will appear here after running the selected ML model."
            >
              <div className="py-10 px-4 text-center space-y-3 bg-[#FAFBF9] rounded-lg border border-dashed border-[#CFD8CB]">
                <Sprout className="w-8 h-8 text-[#2E7D4F] mx-auto" />
                <h4 className="text-sm font-semibold text-[#18221C]">
                  Ready to Predict Kharif Maize Yield
                </h4>
                <p className="text-xs text-[#4F5D54] max-w-sm mx-auto leading-relaxed">
                  Review the district coordinates and environmental inputs on the left, or load a recorded historical season, then click{' '}
                  <strong className="text-[#18221C]">Predict Maize Yield</strong>.
                </p>
                <div className="pt-2 text-[11px] font-mono text-[#707E75]">
                  Active model: {selectedModel} · Target: Yield_Ton_Ha (t/ha)
                </div>
              </div>
            </SectionCard>
          )}
        </div>
      </div>
    </div>
  );
};
