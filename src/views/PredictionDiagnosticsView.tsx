import React, { useMemo, useState } from 'react';
import { ModelName, ResearchDatasetBundle } from '../types/agriculture';
import { computeDistrictSummary, mean } from '../utils/statistics';
import { SectionCard } from '../components/ui/CommonUI';
import {
  BarComparisonChart,
  HistogramChart,
  ScatterPlotChart,
  TrendLineChart,
} from '../components/charts/Charts';

interface PredictionDiagnosticsViewProps {
  bundle: ResearchDatasetBundle;
  selectedModel: ModelName;
  onSelectModel: (model: ModelName) => void;
  selectedDistrict: string;
}

export const PredictionDiagnosticsView: React.FC<PredictionDiagnosticsViewProps> = ({
  bundle,
  selectedModel,
  onSelectModel,
  selectedDistrict,
}) => {
  const [districtErrorMetric, setDistrictErrorMetric] = useState<'mae' | 'mean_error'>('mae');

  const pairedRecords = useMemo(
    () =>
      bundle.records.filter(
        (r) =>
          r.Yield_Ton_Ha !== null &&
          r.predictions?.[selectedModel] !== undefined &&
          Number.isFinite(r.predictions[selectedModel]),
      ),
    [bundle.records, selectedModel],
  );

  // 1. Actual vs Predicted scatter
  const actualVsPredPoints = useMemo(
    () =>
      pairedRecords.map((r) => ({
        x: r.Yield_Ton_Ha!,
        y: r.predictions![selectedModel]!,
        district: r.District,
        year: r.Year,
      })),
    [pairedRecords, selectedModel],
  );

  // 2. Residuals vs Predicted scatter (Residual = Actual - Predicted)
  const residualVsPredPoints = useMemo(
    () =>
      pairedRecords.map((r) => {
        const pred = r.predictions![selectedModel]!;
        return {
          x: pred,
          y: r.Yield_Ton_Ha! - pred,
          district: r.District,
          year: r.Year,
        };
      }),
    [pairedRecords, selectedModel],
  );

  // 3. Residual values for histogram
  const residualValues = useMemo(
    () => residualVsPredPoints.map((p) => p.y),
    [residualVsPredPoints],
  );

  // 4. Year-wise Actual vs Predicted line chart
  const yearComparisonSeries = useMemo(
    () => [
      {
        name: 'Historical Actual',
        color: '#14452F',
        points: bundle.years
          .map((yr) => {
            const rows = pairedRecords.filter((r) => r.Year === yr);
            return rows.length
              ? { x: yr, y: mean(rows.map((r) => r.Yield_Ton_Ha!)) }
              : null;
          })
          .filter((p): p is { x: number; y: number } => p !== null),
      },
      {
        name: `${selectedModel} Predicted`,
        color: '#3D9960',
        dashed: true,
        points: bundle.years
          .map((yr) => {
            const rows = pairedRecords.filter((r) => r.Year === yr);
            return rows.length
              ? { x: yr, y: mean(rows.map((r) => r.predictions![selectedModel]!)) }
              : null;
          })
          .filter((p): p is { x: number; y: number } => p !== null),
      },
    ],
    [bundle.years, pairedRecords, selectedModel],
  );

  // 5. District-wise prediction error
  const districtErrorBars = useMemo(
    () =>
      bundle.districts
        .map((d) => computeDistrictSummary(bundle.records, d.District, selectedModel, d))
        .filter((s): s is NonNullable<typeof s> => s !== null)
        .map((s) => ({
          label: s.district,
          value: districtErrorMetric === 'mae' ? s.mae : s.mean_error,
          hint: `${s.observations} obs · RMSE ${s.rmse.toFixed(3)}`,
          color:
            districtErrorMetric === 'mean_error' && s.mean_error < 0
              ? '#B45309'
              : '#14452F',
        }))
        .sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
        .slice(0, 14),
    [bundle.districts, bundle.records, selectedModel, districtErrorMetric],
  );

  // 6. LOYO Permutation Feature Importance
  const permutationBars = useMemo(
    () =>
      (bundle.featureImportance[selectedModel] ?? []).map((f) => ({
        label: f.label,
        value: f.importance * 100,
      })),
    [bundle.featureImportance, selectedModel],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold text-[#18221C]">
            Prediction Diagnostics
          </h2>
          <p className="text-sm text-[#4F5D54] mt-1">
            Residual behavior, year-wise error stability, district-level deviations, and LOYO permutation feature importance.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="diag-model" className="text-xs font-medium text-[#4F5D54]">
            Evaluated Model
          </label>
          <select
            id="diag-model"
            value={selectedModel}
            onChange={(e) => onSelectModel(e.target.value as ModelName)}
            className="h-9 rounded-lg border border-[#CFD8CB] bg-white px-2.5 text-xs font-medium text-[#18221C]"
          >
            {bundle.models.map((m) => (
              <option key={m.model} value={m.model}>
                {m.model}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SectionCard
          title="Actual vs Predicted Scatter Plot"
          subtitle={`Out-of-fold LOYO predictions for ${selectedModel} against the 1:1 diagonal line.`}
        >
          <ScatterPlotChart
            points={actualVsPredPoints}
            xLabel="Actual Yield (t/ha)"
            yLabel="Predicted Yield (t/ha)"
            referenceLine="diagonal"
          />
        </SectionCard>

        <SectionCard
          title="Residual vs Predicted Plot"
          subtitle="Residual = Actual − Predicted (t/ha). Even scatter around zero indicates unbiased predictions."
        >
          <ScatterPlotChart
            points={residualVsPredPoints}
            xLabel="Predicted Yield (t/ha)"
            yLabel="Residual (t/ha)"
            referenceLine="zero"
          />
        </SectionCard>

        <SectionCard
          title="Residual Distribution"
          subtitle="Histogram of prediction errors (Actual − Predicted) across all LOYO validation folds."
        >
          <HistogramChart values={residualValues} binCount={12} />
        </SectionCard>

        <SectionCard
          title="Year-Wise Actual vs Predicted Comparison"
          subtitle={`State-wide mean Yield_Ton_Ha vs ${selectedModel} LOYO predictions by harvest year.`}
        >
          <TrendLineChart series={yearComparisonSeries} yUnit="t/ha" />
        </SectionCard>

        <SectionCard
          title="District-Wise Prediction Error"
          subtitle="Top 14 districts ranked by absolute error magnitude."
          action={
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#EEF1EC]">
              <button
                type="button"
                onClick={() => setDistrictErrorMetric('mae')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                  districtErrorMetric === 'mae'
                    ? 'bg-white text-[#14452F] shadow-sm'
                    : 'text-[#4F5D54]'
                }`}
              >
                MAE
              </button>
              <button
                type="button"
                onClick={() => setDistrictErrorMetric('mean_error')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                  districtErrorMetric === 'mean_error'
                    ? 'bg-white text-[#14452F] shadow-sm'
                    : 'text-[#4F5D54]'
                }`}
              >
                Mean Bias
              </button>
            </div>
          }
        >
          <BarComparisonChart
            data={districtErrorBars}
            unit="t/ha"
            orientation="horizontal"
            primaryName={districtErrorMetric === 'mae' ? 'District MAE' : 'Mean Error'}
            valueDecimals={3}
            selectedLabel={selectedDistrict}
          />
        </SectionCard>

        <SectionCard
          title="Feature Importance (LOYO Permutation Importance)"
          subtitle={`Normalized feature importance share (%) for ${selectedModel} across Leave-One-Year-Out folds.`}
        >
          <BarComparisonChart
            data={permutationBars}
            unit="%"
            orientation="horizontal"
            primaryName="Permutation Share"
            valueDecimals={1}
          />
        </SectionCard>
      </div>
    </div>
  );
};
