import React, { useMemo, useState } from 'react';
import { Info } from 'lucide-react';
import { ModelName, ResearchDatasetBundle } from '../types/agriculture';
import { MODEL_FEATURES, NUMERIC_ENV_KEYS, NumericEnvKey } from '../data/punjabDistricts';
import { mean } from '../utils/statistics';
import { SectionCard } from '../components/ui/CommonUI';
import {
  BarComparisonChart,
  CorrelationHeatmap,
  TrendLineChart,
} from '../components/charts/Charts';

interface EnvironmentalAnalysisViewProps {
  bundle: ResearchDatasetBundle;
  selectedDistrict: string;
  selectedModel: ModelName;
  onSelectModel: (model: ModelName) => void;
}

export const EnvironmentalAnalysisView: React.FC<EnvironmentalAnalysisViewProps> = ({
  bundle,
  selectedDistrict,
  selectedModel,
  onSelectModel,
}) => {
  const [scopeDistrict, setScopeDistrict] = useState<string>('ALL');
  const [selectedParam, setSelectedParam] = useState<NumericEnvKey>('Rainfall_Total');

  const filteredRecords = useMemo(
    () =>
      scopeDistrict === 'ALL'
        ? bundle.records
        : bundle.records.filter((r) => r.District === scopeDistrict),
    [bundle.records, scopeDistrict],
  );

  // Temperature Mean, Max, Min trends across years
  const temperatureSeries = useMemo(
    () => [
      {
        name: 'Maximum Temp (°C)',
        color: '#B45309',
        points: bundle.years.map((yr) => ({
          x: yr,
          y: mean(filteredRecords.filter((r) => r.Year === yr).map((r) => r.Temperature_Max)),
        })),
      },
      {
        name: 'Mean Temp (°C)',
        color: '#14452F',
        points: bundle.years.map((yr) => ({
          x: yr,
          y: mean(filteredRecords.filter((r) => r.Year === yr).map((r) => r.Temperature_Mean)),
        })),
      },
      {
        name: 'Minimum Temp (°C)',
        color: '#3D9960',
        dashed: true,
        points: bundle.years.map((yr) => ({
          x: yr,
          y: mean(filteredRecords.filter((r) => r.Year === yr).map((r) => r.Temperature_Min)),
        })),
      },
    ],
    [bundle.years, filteredRecords],
  );

  // Selected single environmental parameter trend (Rainfall, Humidity, Wind, Pressure, Solar, etc.)
  const paramMeta = MODEL_FEATURES.find((f) => f.key === selectedParam)!;
  const selectedParamSeries = useMemo(
    () => [
      {
        name: `${paramMeta.label} (${paramMeta.unit})`,
        color: '#14452F',
        points: bundle.years.map((yr) => ({
          x: yr,
          y: mean(filteredRecords.filter((r) => r.Year === yr).map((r) => r[selectedParam])),
        })),
      },
    ],
    [bundle.years, filteredRecords, selectedParam, paramMeta],
  );

  // Rainfall distribution across districts
  const rainfallByDistrict = useMemo(
    () =>
      bundle.districts
        .map((d) => {
          const rows = bundle.records.filter((r) => r.District === d.District);
          return {
            label: d.District,
            value: mean(rows.map((r) => r.Rainfall_Total)),
          };
        })
        .sort((a, b) => b.value - a.value)
        .slice(0, 12),
    [bundle],
  );

  // Correlations with Yield_Ton_Ha
  const yieldCorrelations = useMemo(
    () =>
      bundle.correlationsWithYield.map((c) => ({
        label: c.label,
        value: c.pearson_r,
        hint: c.feature,
        color: c.pearson_r >= 0 ? '#14452F' : '#B45309',
      })),
    [bundle.correlationsWithYield],
  );

  const featureImportanceBars = useMemo(
    () =>
      (bundle.featureImportance[selectedModel] ?? []).map((f) => ({
        label: f.label,
        value: f.importance * 100,
      })),
    [bundle.featureImportance, selectedModel],
  );

  // Multi-parameter seasonal summary comparison
  const envSummaryRows = useMemo(
    () =>
      NUMERIC_ENV_KEYS.map((key) => {
        const meta = MODEL_FEATURES.find((f) => f.key === key)!;
        const vals = filteredRecords.map((r) => r[key]);
        const corr =
          bundle.correlationsWithYield.find((c) => c.feature === key)?.pearson_r ?? 0;
        return {
          key,
          label: meta.label,
          unit: meta.unit,
          meanVal: mean(vals),
          minVal: vals.length ? Math.min(...vals) : 0,
          maxVal: vals.length ? Math.max(...vals) : 0,
          corr,
        };
      }),
    [filteredRecords, bundle.correlationsWithYield],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold text-[#18221C]">
            Environmental Analysis
          </h2>
          <p className="text-sm text-[#4F5D54] mt-1">
            Explore Kharif (June–October) meteorological regimes, Pearson linear correlations, and ML feature importance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="env-scope" className="text-xs font-medium text-[#4F5D54]">
              Scope
            </label>
            <select
              id="env-scope"
              value={scopeDistrict}
              onChange={(e) => setScopeDistrict(e.target.value)}
              className="h-9 rounded-lg border border-[#CFD8CB] bg-white px-2.5 text-xs text-[#18221C]"
            >
              <option value="ALL">All Punjab Districts</option>
              {bundle.districts.map((d) => (
                <option key={d.District} value={d.District}>
                  {d.District} {d.District === selectedDistrict ? '(Active)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="env-model" className="text-xs font-medium text-[#4F5D54]">
              Importance Model
            </label>
            <select
              id="env-model"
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

      {/* Explicit Correlation vs Causation Scientific Disclaimer */}
      <div className="rounded-xl bg-[#FAFBF9] border border-[#DFE4DC] px-4 py-3 flex items-start gap-2.5 text-xs text-[#304237]">
        <Info className="w-4 h-4 text-[#14452F] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="text-[#18221C]">Statistical Interpretation Note:</strong> Pearson correlation coefficients (<code className="font-mono">r</code>) and tree-based feature importance scores measure statistical association and predictive contribution within the historical Punjab Kharif dataset. They{' '}
          <strong className="text-[#18221C]">do not establish direct causal proof</strong> independently of agronomic management, cultivar genetics, or irrigation access.
        </p>
      </div>

      {/* Temperature & Selected Parameter Trends */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SectionCard
          title="Temperature Trends (Mean, Maximum & Minimum)"
          subtitle={`Kharif seasonal air temperatures (°C) across ${
            scopeDistrict === 'ALL' ? 'all districts' : scopeDistrict
          }.`}
        >
          <TrendLineChart series={temperatureSeries} yUnit="°C" yDecimals={1} />
        </SectionCard>

        <SectionCard
          title="Meteorological Parameter Trend Explorer"
          subtitle="Inspect Rainfall, Humidity, Wind Speed, Atmospheric Pressure, or Solar Radiation over time."
          action={
            <select
              aria-label="Select environmental parameter"
              value={selectedParam}
              onChange={(e) => setSelectedParam(e.target.value as NumericEnvKey)}
              className="h-8 rounded-lg border border-[#CFD8CB] bg-[#FAFBF9] px-2 text-xs text-[#18221C]"
            >
              {NUMERIC_ENV_KEYS.map((key) => {
                const meta = MODEL_FEATURES.find((f) => f.key === key)!;
                return (
                  <option key={key} value={key}>
                    {meta.label} ({meta.unit})
                  </option>
                );
              })}
            </select>
          }
        >
          <TrendLineChart
            series={selectedParamSeries}
            yUnit={paramMeta.unit}
            yDecimals={selectedParam === 'Rainfall_Total' ? 0 : 2}
          />
        </SectionCard>
      </div>

      {/* Rainfall Distribution & Correlation with Yield */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SectionCard
          title="Seasonal Rainfall Distribution by District"
          subtitle="Mean cumulative June–October rainfall (mm) across top 12 districts."
        >
          <BarComparisonChart
            data={rainfallByDistrict}
            unit="mm"
            orientation="horizontal"
            primaryName="Mean Rainfall"
            valueDecimals={0}
            selectedLabel={selectedDistrict}
          />
        </SectionCard>

        <SectionCard
          title="Correlation Between Environmental Parameters & Maize Yield"
          subtitle="Pearson correlation (r) with Yield_Ton_Ha. Green = positive association, amber = negative association."
        >
          <BarComparisonChart
            data={yieldCorrelations}
            unit=""
            orientation="horizontal"
            primaryName="Pearson r"
            valueDecimals={3}
          />
        </SectionCard>
      </div>

      {/* Correlation Heatmap & Feature Importance */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <SectionCard
          className="xl:col-span-7"
          title="Environmental & Yield Correlation Matrix Heatmap"
          subtitle="Pairwise Pearson correlation across NASA POWER meteorological features, coordinates, and Yield_Ton_Ha."
        >
          <CorrelationHeatmap
            labels={bundle.correlationMatrix.labels}
            values={bundle.correlationMatrix.values}
          />
        </SectionCard>

        <SectionCard
          className="xl:col-span-5"
          title={`Feature Importance (${selectedModel})`}
          subtitle="Relative contribution share (%) under Leave-One-Year-Out validation."
        >
          <BarComparisonChart
            data={featureImportanceBars}
            unit="%"
            orientation="horizontal"
            primaryName="Importance"
            valueDecimals={1}
          />
        </SectionCard>
      </div>

      {/* Summary Parameter Comparison Table */}
      <SectionCard
        title="Environmental Parameter Comparison Summary"
        subtitle={`Summary statistics for ${
          scopeDistrict === 'ALL' ? 'all districts' : scopeDistrict
        } (${filteredRecords.length} district-year records).`}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#E5EAE2] text-[#707E75]">
                <th className="py-2.5 text-left font-medium">Parameter</th>
                <th className="py-2.5 text-left font-medium">Model Feature</th>
                <th className="py-2.5 text-right font-medium">Mean</th>
                <th className="py-2.5 text-right font-medium">Min</th>
                <th className="py-2.5 text-right font-medium">Max</th>
                <th className="py-2.5 text-right font-medium">Corr. with Yield (r)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1EC]">
              {envSummaryRows.map((row) => {
                const dec = row.key === 'Rainfall_Total' ? 1 : 2;
                return (
                  <tr key={row.key} className="hover:bg-[#FAFBF9]">
                    <td className="py-2.5 font-medium text-[#18221C]">
                      {row.label} <span className="text-[#707E75] font-normal">({row.unit})</span>
                    </td>
                    <td className="py-2.5 font-mono text-[#707E75]">{row.key}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-[#18221C]">
                      {row.meanVal.toFixed(dec)}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-[#4F5D54]">
                      {row.minVal.toFixed(dec)}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-[#4F5D54]">
                      {row.maxVal.toFixed(dec)}
                    </td>
                    <td
                      className={`py-2.5 text-right font-mono tabular-nums font-medium ${
                        row.corr >= 0 ? 'text-[#14452F]' : 'text-[#B45309]'
                      }`}
                    >
                      {row.corr >= 0 ? '+' : ''}
                      {row.corr.toFixed(3)}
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
