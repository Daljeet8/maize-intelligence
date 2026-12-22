import React, { useMemo, useState } from 'react';
import { ModelName, ResearchDatasetBundle } from '../types/agriculture';
import { MODEL_FEATURES, NUMERIC_ENV_KEYS } from '../data/punjabDistricts';
import { computeDistrictSummary, mean } from '../utils/statistics';
import { KPICard, SectionCard } from '../components/ui/CommonUI';
import { PunjabDistrictMap, TrendLineChart, LineSeries } from '../components/charts/Charts';

interface DistrictAnalysisViewProps {
  bundle: ResearchDatasetBundle;
  selectedDistrict: string;
  onSelectDistrict: (district: string) => void;
  selectedModel: ModelName;
  onSelectModel: (model: ModelName) => void;
}

export const DistrictAnalysisView: React.FC<DistrictAnalysisViewProps> = ({
  bundle,
  selectedDistrict,
  onSelectDistrict,
  selectedModel,
  onSelectModel,
}) => {
  const [compareDistrict, setCompareDistrict] = useState<string>('');
  const [mapMetric, setMapMetric] = useState<'avg_yield' | 'mae'>('avg_yield');

  const allSummaries = useMemo(
    () =>
      bundle.districts
        .map((d) => computeDistrictSummary(bundle.records, d.District, selectedModel, d))
        .filter((s): s is NonNullable<typeof s> => s !== null),
    [bundle.districts, bundle.records, selectedModel],
  );

  const primarySummary = useMemo(
    () =>
      allSummaries.find((s) => s.district === selectedDistrict) ?? allSummaries[0] ?? null,
    [allSummaries, selectedDistrict],
  );

  const compareSummary = useMemo(
    () =>
      compareDistrict
        ? allSummaries.find((s) => s.district === compareDistrict) ?? null
        : null,
    [allSummaries, compareDistrict],
  );

  const stateEnvMeans = useMemo(() => {
    const out: Record<string, number> = {};
    for (const key of NUMERIC_ENV_KEYS) {
      out[key] = mean(bundle.records.map((r) => r[key]));
    }
    return out;
  }, [bundle.records]);

  // Historical yield trend + Actual vs Predicted for selected (and optional compare) district
  const trendSeries = useMemo(() => {
    if (!primarySummary) return [];
    const rows = bundle.records
      .filter((r) => r.District === primarySummary.district && r.Yield_Ton_Ha !== null)
      .sort((a, b) => a.Year - b.Year);

    const series: LineSeries[] = [
      {
        name: `${primarySummary.district} Actual`,
        color: '#14452F',
        points: rows.map((r) => ({ x: r.Year, y: r.Yield_Ton_Ha! })),
      },
    ];

    const predRows = rows.filter((r) => r.predictions?.[selectedModel] !== undefined);
    if (predRows.length > 0) {
      series.push({
        name: `${primarySummary.district} ${selectedModel}`,
        color: '#3D9960',
        dashed: true,
        points: predRows.map((r) => ({ x: r.Year, y: r.predictions![selectedModel]! })),
      });
    }

    if (compareSummary && compareSummary.district !== primarySummary.district) {
      const cmpRows = bundle.records
        .filter((r) => r.District === compareSummary.district && r.Yield_Ton_Ha !== null)
        .sort((a, b) => a.Year - b.Year);
      series.push({
        name: `${compareSummary.district} Actual`,
        color: '#B45309',
        points: cmpRows.map((r) => ({ x: r.Year, y: r.Yield_Ton_Ha! })),
      });
    }

    return series;
  }, [bundle.records, primarySummary, compareSummary, selectedModel]);

  if (!primarySummary) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold text-[#18221C]">
            District-Wise Analysis
          </h2>
          <p className="text-sm text-[#4F5D54] mt-1">
            Inspect historical Kharif maize yields, LOYO prediction accuracy, and meteorological normals by Punjab district.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="da-district" className="text-xs font-medium text-[#4F5D54]">
              Primary
            </label>
            <select
              id="da-district"
              value={primarySummary.district}
              onChange={(e) => onSelectDistrict(e.target.value)}
              className="h-9 rounded-lg border border-[#CFD8CB] bg-white px-2.5 text-xs font-medium text-[#18221C]"
            >
              {bundle.districts.map((d) => (
                <option key={d.District} value={d.District}>
                  {d.District}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="da-compare" className="text-xs font-medium text-[#4F5D54]">
              Compare with
            </label>
            <select
              id="da-compare"
              value={compareDistrict}
              onChange={(e) => setCompareDistrict(e.target.value)}
              className="h-9 rounded-lg border border-[#CFD8CB] bg-white px-2.5 text-xs text-[#18221C]"
            >
              <option value="">None (Punjab Mean)</option>
              {bundle.districts
                .filter((d) => d.District !== primarySummary.district)
                .map((d) => (
                  <option key={d.District} value={d.District}>
                    {d.District}
                  </option>
                ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="da-model" className="text-xs font-medium text-[#4F5D54]">
              Model
            </label>
            <select
              id="da-model"
              value={selectedModel}
              onChange={(e) => onSelectModel(e.target.value as ModelName)}
              className="h-9 rounded-lg border border-[#CFD8CB] bg-white px-2.5 text-xs text-[#18221C]"
            >
              {bundle.models.map((m) => (
                <option key={m.model} value={m.model}>
                  {m.model}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* District KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          title={`${primarySummary.district} Average Yield`}
          value={primarySummary.avg_yield.toFixed(2)}
          unit="t/ha"
          subtitle={`Range: ${primarySummary.min_yield.toFixed(2)}–${primarySummary.max_yield.toFixed(2)} t/ha`}
          accent
        />
        <KPICard
          title="District-Wise MAE"
          value={primarySummary.mae.toFixed(3)}
          unit="t/ha"
          subtitle={`Model: ${selectedModel}`}
          tooltip="Mean Absolute Error across LOYO predictions for this district."
        />
        <KPICard
          title="Mean Prediction Error"
          value={`${primarySummary.mean_error >= 0 ? '+' : ''}${primarySummary.mean_error.toFixed(3)}`}
          unit="t/ha"
          subtitle="Mean(Actual − Predicted)"
          tooltip="Positive values indicate the model slightly underpredicted historical yield; negative values indicate overprediction."
        />
        <KPICard
          title="Available Observations"
          value={primarySummary.observations}
          subtitle={`${primarySummary.lat.toFixed(2)}°N, ${primarySummary.lon.toFixed(2)}°E · ${primarySummary.zone}`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Punjab Spatial Coordinate Visualization */}
        <SectionCard
          className="lg:col-span-6"
          title="Punjab District Spatial Distribution"
          subtitle="Plotted using exact NASA POWER district headquarters reference coordinates (Lat / Lon)."
          action={
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#EEF1EC]">
              <button
                type="button"
                onClick={() => setMapMetric('avg_yield')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  mapMetric === 'avg_yield'
                    ? 'bg-white text-[#14452F] shadow-sm'
                    : 'text-[#4F5D54] hover:text-[#18221C]'
                }`}
              >
                Mean Yield
              </button>
              <button
                type="button"
                onClick={() => setMapMetric('mae')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  mapMetric === 'mae'
                    ? 'bg-white text-[#14452F] shadow-sm'
                    : 'text-[#4F5D54] hover:text-[#18221C]'
                }`}
              >
                Model MAE
              </button>
            </div>
          }
        >
          <PunjabDistrictMap
            summaries={allSummaries}
            selectedDistrict={primarySummary.district}
            compareDistrict={compareSummary?.district}
            metric={mapMetric}
            onSelectDistrict={onSelectDistrict}
          />
        </SectionCard>

        {/* Historical Yield Trend & Actual vs Predicted */}
        <SectionCard
          className="lg:col-span-6"
          title="Historical Yield Trend & Actual vs Predicted"
          subtitle={`Year-by-year Kharif yield trajectory for ${primarySummary.district}${
            compareSummary ? ` vs ${compareSummary.district}` : ''
          }.`}
        >
          <TrendLineChart series={trendSeries} yUnit="t/ha" height={320} />
        </SectionCard>
      </div>

      {/* Environmental Profile Table */}
      <SectionCard
        title={`Environmental Profile: ${primarySummary.district}`}
        subtitle={`Multi-year June–October averages compared against ${
          compareSummary ? compareSummary.district : 'Punjab State Average'
        }.`}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#E5EAE2] text-[#707E75]">
                <th className="py-2.5 text-left font-medium">Environmental Feature</th>
                <th className="py-2.5 text-left font-medium">Notebook Column</th>
                <th className="py-2.5 text-right font-medium">{primarySummary.district}</th>
                <th className="py-2.5 text-right font-medium">
                  {compareSummary ? compareSummary.district : 'Punjab Average'}
                </th>
                <th className="py-2.5 text-right font-medium">Difference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1EC]">
              {NUMERIC_ENV_KEYS.map((key) => {
                const meta = MODEL_FEATURES.find((f) => f.key === key)!;
                const val = primarySummary.env_profile[key];
                const refVal = compareSummary
                  ? compareSummary.env_profile[key]
                  : stateEnvMeans[key];
                const diff = val - refVal;
                const decimals = key === 'Rainfall_Total' ? 1 : 2;
                return (
                  <tr key={key} className="hover:bg-[#FAFBF9]">
                    <td className="py-2.5 font-medium text-[#18221C]">
                      {meta.label} <span className="text-[#707E75] font-normal">({meta.unit})</span>
                    </td>
                    <td className="py-2.5 font-mono text-[#707E75]">{key}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums font-semibold text-[#14452F]">
                      {val.toFixed(decimals)}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-[#4F5D54]">
                      {refVal.toFixed(decimals)}
                    </td>
                    <td
                      className={`py-2.5 text-right font-mono tabular-nums ${
                        diff >= 0 ? 'text-[#14452F]' : 'text-[#B45309]'
                      }`}
                    >
                      {diff >= 0 ? '+' : ''}
                      {diff.toFixed(decimals)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
};
