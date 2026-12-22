import React, { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  ModelName,
  NavSection,
  ResearchDatasetBundle,
} from '../types/agriculture';
import { NUMERIC_ENV_KEYS, MODEL_FEATURES } from '../data/punjabDistricts';
import { mean } from '../utils/statistics';
import { KPICard, SectionCard } from '../components/ui/CommonUI';
import {
  BarComparisonChart,
  ScatterPlotChart,
  TrendLineChart,
} from '../components/charts/Charts';

interface OverviewViewProps {
  bundle: ResearchDatasetBundle;
  selectedDistrict: string;
  selectedModel: ModelName;
  onSelectModel: (model: ModelName) => void;
  onNavigate: (section: NavSection) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  bundle,
  selectedDistrict,
  selectedModel,
  onSelectModel,
  onNavigate,
}) => {
  const [districtFilter, setDistrictFilter] = useState<string>('ALL');
  const [yearFilter, setYearFilter] = useState<string>('ALL');

  const validRecords = useMemo(
    () =>
      bundle.records.filter(
        (r) =>
          r.Yield_Ton_Ha !== null &&
          (districtFilter === 'ALL' || r.District === districtFilter) &&
          (yearFilter === 'ALL' || r.Year === Number(yearFilter)),
      ),
    [bundle.records, districtFilter, yearFilter],
  );

  const totalObserved = useMemo(
    () => bundle.records.filter((r) => r.Yield_Ton_Ha !== null).length,
    [bundle.records],
  );

  const bestMetrics = useMemo(
    () => bundle.models.find((m) => m.model === bundle.bestModel) ?? bundle.models[0],
    [bundle.models, bundle.bestModel],
  );

  // 1. District-wise maize yield comparison (uses yearFilter if chosen)
  const districtYieldBars = useMemo(() => {
    const source = bundle.records.filter(
      (r) => r.Yield_Ton_Ha !== null && (yearFilter === 'ALL' || r.Year === Number(yearFilter)),
    );
    return bundle.districts
      .map((d) => {
        const rows = source.filter((r) => r.District === d.District);
        return {
          label: d.District,
          value: mean(rows.map((r) => r.Yield_Ton_Ha!)),
          hint: `${rows.length} obs`,
        };
      })
      .filter((d) => d.value > 0)
      .sort((a, b) => b.value - a.value)
      .slice(0, 12);
  }, [bundle, yearFilter]);

  // 2. Year-wise average maize yield trend (uses districtFilter if chosen)
  const yearTrendSeries = useMemo(() => {
    const source = bundle.records.filter(
      (r) =>
        r.Yield_Ton_Ha !== null &&
        (districtFilter === 'ALL' || r.District === districtFilter),
    );
    const actualPts = bundle.years
      .map((yr) => {
        const rows = source.filter((r) => r.Year === yr);
        return rows.length
          ? { x: yr, y: mean(rows.map((r) => r.Yield_Ton_Ha!)) }
          : null;
      })
      .filter((p): p is { x: number; y: number } => p !== null);

    const predPts = bundle.years
      .map((yr) => {
        const rows = source.filter(
          (r) => r.Year === yr && r.predictions?.[selectedModel] !== undefined,
        );
        return rows.length
          ? { x: yr, y: mean(rows.map((r) => r.predictions![selectedModel]!)) }
          : null;
      })
      .filter((p): p is { x: number; y: number } => p !== null);

    return [
      { name: 'Actual Yield', color: '#14452F', points: actualPts },
      ...(predPts.length > 0
        ? [{ name: `${selectedModel} Pred`, color: '#3D9960', dashed: true, points: predPts }]
        : []),
    ];
  }, [bundle, districtFilter, selectedModel]);

  // 3. Actual vs Predicted scatter points
  const scatterPoints = useMemo(
    () =>
      validRecords
        .filter((r) => r.predictions?.[selectedModel] !== undefined)
        .map((r) => ({
          x: r.Yield_Ton_Ha!,
          y: r.predictions![selectedModel]!,
          district: r.District,
          year: r.Year,
        })),
    [validRecords, selectedModel],
  );

  // 4. Environmental parameter overview summary
  const envOverview = useMemo(() => {
    const src = validRecords.length > 0 ? validRecords : bundle.records;
    return NUMERIC_ENV_KEYS.map((key) => {
      const meta = MODEL_FEATURES.find((f) => f.key === key)!;
      const vals = src.map((r) => r[key]);
      return {
        key,
        label: meta.label,
        unit: meta.unit,
        avg: mean(vals),
        min: vals.length ? Math.min(...vals) : 0,
        max: vals.length ? Math.max(...vals) : 0,
      };
    });
  }, [validRecords, bundle.records]);

  // 5. Model performance comparison bars
  const modelPerfBars = useMemo(
    () =>
      [...bundle.models]
        .sort((a, b) => a.rank - b.rank)
        .map((m) => ({
          label: m.model,
          value: m.rmse,
          secondaryValue: m.mae,
          hint: `R² = ${m.r2.toFixed(3)}`,
        })),
    [bundle.models],
  );

  // 6. Top environmental features influencing yield
  const topFeatureBars = useMemo(
    () =>
      (bundle.featureImportance[selectedModel] ?? []).slice(0, 8).map((f) => ({
        label: f.label,
        value: f.importance * 100,
      })),
    [bundle.featureImportance, selectedModel],
  );

  const yearMin = bundle.years[0] ?? '—';
  const yearMax = bundle.years[bundle.years.length - 1] ?? '—';

  return (
    <div className="space-y-6">
      {/* Page Title & Quick Action */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold text-[#18221C]">
            Research Overview
          </h2>
          <p className="text-sm text-[#4F5D54] mt-1">
            District-Wise Maize Yield Prediction in Punjab, India · Kharif Season (June–October) · Target:{' '}
            <code className="font-mono text-xs text-[#18221C]">Yield_Ton_Ha</code> (t/ha)
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('predict')}
          className="h-10 px-4 rounded-lg bg-[#14452F] hover:bg-[#0F3524] text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 self-start md:self-auto transition-colors"
        >
          <span>Open Yield Prediction</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* KPI Strip (7 required metrics populated strictly from loaded bundle) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3.5">
        <KPICard
          title="Total Districts"
          value={bundle.districts.length}
          subtitle="Punjab reference grid"
        />
        <KPICard
          title="Observations"
          value={totalObserved}
          subtitle="District-year records"
        />
        <KPICard
          title="Year Coverage"
          value={`${yearMin}–${yearMax}`}
          subtitle={`${bundle.years.length} Kharif seasons`}
        />
        <KPICard
          title="Best ML Model"
          value={bestMetrics?.model.replace(' Regression', '') ?? '—'}
          subtitle="Ranked by lowest LOYO RMSE"
          accent
        />
        <KPICard
          title="Best Model RMSE"
          value={bestMetrics ? bestMetrics.rmse.toFixed(3) : '—'}
          unit="t/ha"
          subtitle="Leave-One-Year-Out"
          tooltip="Root Mean Squared Error across all Leave-One-Year-Out validation folds."
        />
        <KPICard
          title="Best Model MAE"
          value={bestMetrics ? bestMetrics.mae.toFixed(3) : '—'}
          unit="t/ha"
          subtitle="Mean Absolute Error"
          tooltip="Average absolute deviation between predicted and historical Yield_Ton_Ha."
        />
        <KPICard
          title="Best Model R²"
          value={bestMetrics ? bestMetrics.r2.toFixed(3) : '—'}
          subtitle="Explained variance"
          tooltip="Coefficient of determination computed out-of-fold across LOYO validation."
        />
      </div>

      {/* Filters Toolbar */}
      <div className="rounded-xl bg-white border border-[#DFE4DC] p-3.5 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="ov-district" className="text-xs font-medium text-[#4F5D54]">
            District
          </label>
          <select
            id="ov-district"
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            className="h-9 rounded-lg border border-[#CFD8CB] bg-[#FAFBF9] px-2.5 text-xs text-[#18221C]"
          >
            <option value="ALL">All Districts ({bundle.districts.length})</option>
            {bundle.districts.map((d) => (
              <option key={d.District} value={d.District}>
                {d.District}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="ov-year" className="text-xs font-medium text-[#4F5D54]">
            Year
          </label>
          <select
            id="ov-year"
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="h-9 rounded-lg border border-[#CFD8CB] bg-[#FAFBF9] px-2.5 text-xs text-[#18221C]"
          >
            <option value="ALL">All Years ({bundle.years.length})</option>
            {bundle.years.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="ov-model" className="text-xs font-medium text-[#4F5D54]">
            Model
          </label>
          <select
            id="ov-model"
            value={selectedModel}
            onChange={(e) => onSelectModel(e.target.value as ModelName)}
            className="h-9 rounded-lg border border-[#CFD8CB] bg-[#FAFBF9] px-2.5 text-xs text-[#18221C]"
          >
            {bundle.models.map((m) => (
              <option key={m.model} value={m.model}>
                {m.model}
              </option>
            ))}
          </select>
        </div>

        <span className="ml-auto text-xs text-[#707E75] font-mono tabular-nums">
          Showing {validRecords.length} filtered records · Active topbar district: {selectedDistrict}
        </span>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SectionCard
          title="1. District-Wise Maize Yield Comparison"
          subtitle={`Top 12 districts by mean Yield_Ton_Ha${yearFilter !== 'ALL' ? ` in ${yearFilter}` : ' across all years'}.`}
        >
          <BarComparisonChart
            data={districtYieldBars}
            unit="t/ha"
            orientation="horizontal"
            primaryName="Mean Yield"
            selectedLabel={selectedDistrict}
          />
        </SectionCard>

        <SectionCard
          title="2. Year-Wise Average Maize Yield Trend"
          subtitle={
            districtFilter === 'ALL'
              ? `State-wide Kharif mean actual vs ${selectedModel} LOYO predictions.`
              : `${districtFilter} historical actual vs ${selectedModel} predictions.`
          }
        >
          <TrendLineChart series={yearTrendSeries} yUnit="t/ha" />
        </SectionCard>

        <SectionCard
          title="3. Actual vs Predicted Yield"
          subtitle={`LOYO out-of-fold scatter for ${selectedModel} against 1:1 identity line.`}
          tooltip="Points lying close to the dashed diagonal line represent accurate predictions."
        >
          <ScatterPlotChart
            points={scatterPoints}
            xLabel="Actual Yield (t/ha)"
            yLabel="Predicted Yield (t/ha)"
            referenceLine="diagonal"
          />
        </SectionCard>

        <SectionCard
          title="4. Environmental Parameter Overview"
          subtitle="Seasonal mean and range across the active filter selection (NASA POWER Kharif)."
        >
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#E5EAE2] text-[#707E75]">
                  <th className="py-2 text-left font-medium">Parameter</th>
                  <th className="py-2 text-right font-medium">Mean</th>
                  <th className="py-2 text-right font-medium">Min</th>
                  <th className="py-2 text-right font-medium">Max</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1EC]">
                {envOverview.map((item) => (
                  <tr key={item.key} className="hover:bg-[#FAFBF9]">
                    <td className="py-2 text-[#18221C] font-medium">
                      {item.label}{' '}
                      <span className="text-[#707E75] font-normal">({item.unit})</span>
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums text-[#14452F] font-medium">
                      {item.avg.toFixed(item.key === 'Rainfall_Total' ? 1 : 2)}
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums text-[#4F5D54]">
                      {item.min.toFixed(item.key === 'Rainfall_Total' ? 1 : 2)}
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums text-[#4F5D54]">
                      {item.max.toFixed(item.key === 'Rainfall_Total' ? 1 : 2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard
          title="5. Model Performance Comparison (LOYO)"
          subtitle="Comparing RMSE (dark green) and MAE (sage green) in t/ha — lower values indicate higher accuracy."
        >
          <BarComparisonChart
            data={modelPerfBars}
            unit="t/ha"
            orientation="vertical"
            primaryName="RMSE"
            secondaryName="MAE"
            valueDecimals={3}
          />
        </SectionCard>

        <SectionCard
          title="6. Top Environmental Features Influencing Yield"
          subtitle={`Relative importance share (%) for ${selectedModel} under LOYO validation.`}
        >
          <BarComparisonChart
            data={topFeatureBars}
            unit="%"
            orientation="horizontal"
            primaryName="Importance"
            valueDecimals={1}
          />
        </SectionCard>
      </div>
    </div>
  );
};
