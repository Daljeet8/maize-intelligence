import React, { useMemo } from 'react';
import { Award } from 'lucide-react';
import { ModelName, ResearchDatasetBundle } from '../types/agriculture';
import { KPICard, SectionCard } from '../components/ui/CommonUI';
import { BarComparisonChart, TrendLineChart } from '../components/charts/Charts';

interface ModelPerformanceViewProps {
  bundle: ResearchDatasetBundle;
  selectedModel: ModelName;
  onSelectModel: (model: ModelName) => void;
}

export const ModelPerformanceView: React.FC<ModelPerformanceViewProps> = ({
  bundle,
  selectedModel,
  onSelectModel,
}) => {
  const rankedModels = useMemo(
    () => [...bundle.models].sort((a, b) => a.rank - b.rank),
    [bundle.models],
  );

  const best = rankedModels[0];

  const errorBars = useMemo(
    () =>
      rankedModels.map((m) => ({
        label: m.model,
        value: m.rmse,
        secondaryValue: m.mae,
        hint: `Rank #${m.rank} · R² = ${m.r2.toFixed(3)}`,
      })),
    [rankedModels],
  );

  const r2Bars = useMemo(
    () =>
      rankedModels.map((m) => ({
        label: m.model,
        value: Math.max(0, m.r2),
        hint: `${m.n_observations} LOYO obs`,
        color: m.model === bundle.bestModel ? '#14452F' : '#5E9873',
      })),
    [rankedModels, bundle.bestModel],
  );

  const yearWiseRmseSeries = useMemo(() => {
    const colorMap: Record<ModelName, { color: string; dashed?: boolean }> = {
      'Gradient Boosting': { color: '#14452F' },
      'Random Forest': { color: '#3D9960' },
      'Ridge Regression': { color: '#B45309', dashed: true },
    };

    return rankedModels.map((m) => ({
      name: m.model,
      color: colorMap[m.model]?.color ?? '#14452F',
      dashed: colorMap[m.model]?.dashed,
      points: m.year_wise.map((yw) => ({ x: yw.year, y: yw.rmse })),
    }));
  }, [rankedModels]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold text-[#18221C]">
            Model Performance (Leave-One-Year-Out Validation)
          </h2>
          <p className="text-sm text-[#4F5D54] mt-1">
            Out-of-fold temporal generalization across Ridge Regression, Random Forest, and Gradient Boosting.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="mp-model" className="text-xs font-medium text-[#4F5D54]">
            Active Workspace Model
          </label>
          <select
            id="mp-model"
            value={selectedModel}
            onChange={(e) => onSelectModel(e.target.value as ModelName)}
            className="h-9 rounded-lg border border-[#CFD8CB] bg-white px-2.5 text-xs font-medium text-[#18221C]"
          >
            {rankedModels.map((m) => (
              <option key={m.model} value={m.model}>
                #{m.rank} {m.model}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Top Ranked Summary Cards */}
      {best && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard
            title="Rank #1 Best Model"
            value={best.model}
            subtitle="Lowest LOYO RMSE"
            accent
          />
          <KPICard
            title="Best LOYO RMSE"
            value={best.rmse.toFixed(4)}
            unit="t/ha"
            subtitle="Root Mean Squared Error"
            tooltip="Penalizes larger prediction errors more heavily than MAE; lower is better."
          />
          <KPICard
            title="Best LOYO MAE"
            value={best.mae.toFixed(4)}
            unit="t/ha"
            subtitle="Mean Absolute Error"
          />
          <KPICard
            title="Best LOYO R²"
            value={best.r2.toFixed(4)}
            subtitle={`Evaluated over ${best.n_observations} observations`}
          />
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SectionCard
          title="RMSE & MAE Comparison Across Models"
          subtitle="Dark green = RMSE (t/ha); sage green = MAE (t/ha). Lower errors indicate stronger accuracy."
        >
          <BarComparisonChart
            data={errorBars}
            unit="t/ha"
            orientation="vertical"
            primaryName="RMSE"
            secondaryName="MAE"
            valueDecimals={3}
            onSelect={(lbl) => onSelectModel(lbl as ModelName)}
          />
        </SectionCard>

        <SectionCard
          title="Coefficient of Determination (R²) Comparison"
          subtitle="Proportion of historical Yield_Ton_Ha variance explained in unseen held-out years."
        >
          <BarComparisonChart
            data={r2Bars}
            unit=""
            orientation="vertical"
            primaryName="R²"
            valueDecimals={3}
            onSelect={(lbl) => onSelectModel(lbl as ModelName)}
          />
        </SectionCard>
      </div>

      <SectionCard
        title="Year-Wise Leave-One-Year-Out (LOYO) RMSE Trajectory"
        subtitle="Each point shows validation RMSE (t/ha) when that entire Kharif year is held out from training."
      >
        <TrendLineChart series={yearWiseRmseSeries} yUnit="t/ha" yDecimals={3} />
      </SectionCard>

      {/* Summary Table */}
      <SectionCard
        title="Model Performance Summary Table"
        subtitle="Ranked strictly by LOYO RMSE ascending across all evaluated observations."
      >
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#E5EAE2] text-[#707E75]">
                <th className="py-2.5 text-left font-medium">Rank</th>
                <th className="py-2.5 text-left font-medium">Model Name</th>
                <th className="py-2.5 text-right font-medium">R² Score</th>
                <th className="py-2.5 text-right font-medium">RMSE (t/ha)</th>
                <th className="py-2.5 text-right font-medium">MAE (t/ha)</th>
                <th className="py-2.5 text-right font-medium">Evaluated Obs.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1EC]">
              {rankedModels.map((m) => {
                const isBest = m.rank === 1;
                return (
                  <tr
                    key={m.model}
                    onClick={() => onSelectModel(m.model)}
                    className={`cursor-pointer transition-colors ${
                      m.model === selectedModel ? 'bg-[#E8F3EC]/55' : 'hover:bg-[#FAFBF9]'
                    }`}
                  >
                    <td className="py-3 font-mono tabular-nums font-semibold text-[#14452F]">
                      #{m.rank}
                    </td>
                    <td className="py-3 font-medium text-[#18221C]">
                      <span className="inline-flex items-center gap-1.5">
                        {isBest && <Award className="w-3.5 h-3.5 text-[#14452F]" />}
                        <span>{m.model}</span>
                      </span>
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums text-[#18221C]">
                      {m.r2.toFixed(4)}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums font-semibold text-[#14452F]">
                      {m.rmse.toFixed(4)}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums text-[#304237]">
                      {m.mae.toFixed(4)}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums text-[#4F5D54]">
                      {m.n_observations}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Plain-language interpretation */}
        {best && (
          <div className="mt-4 rounded-lg bg-[#FAFBF9] border border-[#E5EAE2] p-4 text-xs text-[#304237] leading-relaxed">
            <p className="font-semibold text-[#18221C] mb-1">
              Why {best.model} Ranks #1 Under LOYO Validation
            </p>
            <p>
              Under Leave-One-Year-Out testing, each model predicts an unseen Kharif harvest year using weather-yield patterns learned from all other years.{' '}
              <strong className="text-[#18221C]">{best.model}</strong> achieves the lowest RMSE (
              <span className="font-mono">{best.rmse.toFixed(3)} t/ha</span>) and highest R² (
              <span className="font-mono">{best.r2.toFixed(3)}</span>) because ensemble tree models capture non-linear agronomic responses—such as diminishing returns from excessive monsoon rainfall and heat-stress penalties above optimal temperature thresholds—whereas linear Ridge Regression assumes strictly additive linear slopes.
            </p>
          </div>
        )}
      </SectionCard>
    </div>
  );
};
