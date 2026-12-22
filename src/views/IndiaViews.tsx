import React, { FormEvent, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Download, MapPinned, Sprout } from 'lucide-react';
import {
  BarComparisonChart,
  CorrelationHeatmap,
  HistogramChart,
  LineSeries,
  ScatterPlotChart,
  TrendLineChart,
} from '../components/charts/Charts';
import { KPICard, SectionCard } from '../components/ui/CommonUI';
import { predictIndiaYield } from '../services/indiaApi';
import {
  IndiaDataBundle,
  IndiaRecord,
  ModelEvaluation,
  PredictionInputs,
  PredictionResult,
  WeatherFeature,
  YieldScenario,
  WorkspaceSection,
} from '../types/indiaAgriculture';

const WEATHER_META: Record<WeatherFeature, { label: string; unit: string }> = {
  T2M_Mean: { label: 'Mean temperature', unit: '°C' },
  T2M_Max_Mean: { label: 'Mean daily maximum temperature', unit: '°C' },
  T2M_Min_Mean: { label: 'Mean daily minimum temperature', unit: '°C' },
  T2M_Max_Season_Max: { label: 'Seasonal maximum temperature', unit: '°C' },
  T2M_Min_Season_Min: { label: 'Seasonal minimum temperature', unit: '°C' },
  Dewpoint_Mean: { label: 'Mean dew point', unit: '°C' },
  Humidity_Mean: { label: 'Mean relative humidity', unit: '%' },
  Rainfall_Total: { label: 'Total seasonal rainfall', unit: 'mm' },
  Rainfall_Daily_Mean: { label: 'Mean daily rainfall', unit: 'mm/day' },
  Wind2m_Mean: { label: 'Mean wind speed at 2 m', unit: 'm/s' },
  Wind10m_Mean: { label: 'Mean wind speed at 10 m', unit: 'm/s' },
  Solar_Radiation_Mean: { label: 'Mean solar radiation', unit: 'MJ/m²/day' },
  Pressure_Mean: { label: 'Mean surface pressure', unit: 'kPa' },
};

interface IndiaViewsProps {
  bundle: IndiaDataBundle;
  section: WorkspaceSection;
  state: string;
  district: string;
  agriculturalYear: string;
  records: IndiaRecord[];
  stateRecords: IndiaRecord[];
  districts: string[];
  years: string[];
  activeRecord: IndiaRecord | null;
  yieldScenario: YieldScenario | null;
  onYieldScenarioChange: (scenario: YieldScenario) => void;
  onOpenEnvironment: () => void;
}

function average(values: number[]): number | null {
  const valid = values.filter(Number.isFinite);
  return valid.length ? valid.reduce((total, value) => total + value, 0) / valid.length : null;
}

function fmt(value: number | null | undefined, digits = 2): string {
  return value == null || !Number.isFinite(value)
    ? '—'
    : value.toLocaleString('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

function SectionTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mb-5">
      <h2 className="text-xl font-semibold text-[#18221C]">{title}</h2>
      <p className="mt-1 text-sm leading-relaxed text-[#4F5D54]">{subtitle}</p>
    </div>
  );
}

function stateSummary(records: IndiaRecord[]) {
  const grouped = new Map<string, IndiaRecord[]>();
  for (const record of records) {
    const rows = grouped.get(record.State) ?? [];
    rows.push(record);
    grouped.set(record.State, rows);
  }
  return [...grouped.entries()].map(([name, rows]) => ({
    name,
    districts: new Set(rows.map((row) => row.District)).size,
    observations: rows.length,
    meanYield: average(rows.map((row) => row.Yield_t_ha)) ?? 0,
  })).sort((a, b) => a.name.localeCompare(b.name));
}

function DashboardView({
  bundle,
  state,
  district,
  agriculturalYear,
  records,
  stateRecords,
  districts,
  activeRecord,
}: IndiaViewsProps) {
  const districtRecords = stateRecords.filter((row) => row.District === district);
  const historicalMean = average(districtRecords.map((row) => row.Yield_t_ha));
  const hasSelectedHistoricalYear = bundle.records.some(
    (row) => row.Agricultural_Year === agriculturalYear,
  );
  const latestHistoricalYear = bundle.records
    .map((row) => row.Agricultural_Year)
    .sort((a, b) => a.localeCompare(b))
    .filter((value, index, values) => values.indexOf(value) === index)
    .at(-1);
  const summaryYear = hasSelectedHistoricalYear
    ? agriculturalYear
    : latestHistoricalYear ?? '';
  const summaryRecords = bundle.records.filter(
    (row) => row.Agricultural_Year === summaryYear,
  );
  const stateSummaries = stateSummary(summaryRecords);
  const stateYieldBars = stateSummaries.map((item) => ({
    label: item.name,
    value: item.meanYield,
    hint: `${item.districts} districts · ${item.observations.toLocaleString('en-IN')} records`,
  }));
  const trend: LineSeries[] = [
    {
      name: `${district} actual yield`,
      color: '#14452F',
      points: districtRecords
        .slice()
        .sort((a, b) => a.Year - b.Year)
        .map((row) => ({ x: row.Year, y: row.Yield_t_ha })),
    },
    {
      name: 'Random Forest GroupKFold validation estimate',
      color: '#C4792A',
      dashed: true,
      points: districtRecords
        .filter((row) => row.Predicted_Yield_t_ha !== null)
        .slice()
        .sort((a, b) => a.Year - b.Year)
        .map((row) => ({ x: row.Year, y: row.Predicted_Yield_t_ha! })),
    },
  ];
  const selectedYearNumber = Number(agriculturalYear.slice(0, 4));
  const futureSelected = selectedYearNumber >= 2023;

  return (
    <div className="space-y-6">
      <SectionTitle
        title="India-wide research overview"
        subtitle="District-year observations and validation estimates from the supplied finalized exports. Select a state, district and agricultural year above to filter the workspace."
      />
      {futureSelected && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950">
          <strong>{agriculturalYear} is a future estimate period.</strong>{' '}
          Historical charts below remain at the latest available observed year.
          Yield values are not observed and are not accuracy-tested.
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <KPICard title="States covered" value={bundle.overview.total_states} subtitle="Available in dataset" />
        <KPICard title="Districts covered" value={bundle.overview.total_districts} subtitle="Unique state–district pairs" />
        <KPICard title="District-year observations" value={bundle.overview.total_observations.toLocaleString('en-IN')} subtitle="Actual yield records" />
        <KPICard title="Study period" value={bundle.overview.study_period} subtitle="Agricultural years" />
        <KPICard title="Selected district" value={district || '—'} subtitle={state} />
        <KPICard
          title="District historical mean"
          value={fmt(historicalMean)}
          unit="t/ha"
          subtitle="Average observed yield across available years"
          accent
        />
      </div>
      {activeRecord && (
        <div className="grid gap-4 lg:grid-cols-2">
          <SectionCard
            title={`${district}, ${state} · ${activeRecord.Agricultural_Year}`}
            subtitle="District-level actual yield and out-of-fold estimate. The estimate is a historical GroupKFold validation prediction, not a future forecast."
          >
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <ValueTile label="Actual yield" value={fmt(activeRecord.Yield_t_ha)} unit="t/ha" />
              <ValueTile label="Validation estimate" value={fmt(activeRecord.Predicted_Yield_t_ha)} unit="t/ha" />
              <ValueTile label="Actual − estimate" value={fmt(activeRecord.Residual_t_ha)} unit="t/ha" />
              <ValueTile label="CV fold" value={activeRecord.Fold == null ? '—' : String(activeRecord.Fold)} />
            </div>
          </SectionCard>
          <SectionCard
            title="Actual vs validation estimate"
            subtitle="Only Random Forest district-year out-of-fold predictions are included in the supplied prediction export."
          >
            <BarComparisonChart
              data={[
                { label: 'Actual', value: activeRecord.Yield_t_ha, color: '#14452F' },
                ...(activeRecord.Predicted_Yield_t_ha === null
                  ? []
                  : [{ label: 'GroupKFold estimate', value: activeRecord.Predicted_Yield_t_ha, color: '#C4792A' }]),
              ]}
              unit="t/ha"
              orientation="vertical"
              primaryName="Yield"
            />
          </SectionCard>
        </div>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        <SectionCard
          title={`Historical yield trend · ${district}`}
          subtitle="Agricultural years are plotted by their starting calendar year. Dashed line denotes historical cross-validation output, not a future forecast."
        >
          <TrendLineChart series={trend} yUnit="t/ha" />
        </SectionCard>
        <SectionCard
          title="Descriptive yield summary by state"
          subtitle="Mean of district-level observed records, grouped by state. These are descriptive statistics, not state-level model predictions."
        >
          <BarComparisonChart
            data={stateYieldBars}
            unit="t/ha"
            orientation="horizontal"
            primaryName="Mean observed yield"
            selectedLabel={state}
            valueDecimals={2}
          />
        </SectionCard>
      </div>
      <p className="text-xs text-[#707E75]">
        Current filter: {state} · {district} · {futureSelected
          ? 'future period; no historical record for this year'
          : `${records.length} historical record(s)`} · {districts.length} districts available in this state.
      </p>
    </div>
  );
}

function ValueTile({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="rounded-lg border border-[#E5EAE2] bg-[#FAFBF9] p-3">
      <p className="text-[11px] text-[#707E75]">{label}</p>
      <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#18221C]">
        {value}
        {unit && <span className="ml-1 text-[11px] font-normal text-[#707E75]">{unit}</span>}
      </p>
    </div>
  );
}

function MapView({ bundle, state }: IndiaViewsProps) {
  const summary = stateSummary(bundle.records);
  const selected = bundle.records.filter((row) => row.State === state);
  const districts = [...new Set(selected.map((row) => row.District))].sort();
  const [geoFeatures, setGeoFeatures] = useState<Array<{
    properties: { name: string; geo_name: string };
    geometry: { type: 'Polygon' | 'MultiPolygon'; coordinates: number[][][] | number[][][][] };
  }>>([]);
  const [geoError, setGeoError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/india_district_boundaries.geojson')
      .then((response) => {
        if (!response.ok) throw new Error(`Boundary asset returned HTTP ${response.status}`);
        return response.json();
      })
      .then((collection: {
        features: Array<{
          properties: { name: string; geo_name: string };
          geometry: { type: 'Polygon' | 'MultiPolygon'; coordinates: number[][][] | number[][][][] };
        }>;
      }) => {
        if (!cancelled) setGeoFeatures(collection.features);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setGeoError(error instanceof Error ? error.message : 'Unable to load district boundaries.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const normalizeDistrictName = (value: string) =>
    value
      .normalize('NFKD')
      .replace(/[^\w\s]/g, '')
      .replace(/[^a-zA-Z]/g, '')
      .toLowerCase();
  const selectedDistrictNames = new Set(districts.map(normalizeDistrictName));

  const projectPoint = (longitude: number, latitude: number) => {
    const x = ((longitude - 68) / (98 - 68)) * 760;
    const y = ((37 - latitude) / (37 - 6)) * 620;
    return [x, y] as const;
  };
  const polygonPaths = geoFeatures.flatMap((feature) => {
    const polygons =
      feature.geometry.type === 'MultiPolygon'
        ? (feature.geometry.coordinates as number[][][][])
        : [(feature.geometry.coordinates as number[][][])];
    const isSelected = selectedDistrictNames.has(normalizeDistrictName(feature.properties.name));
    return polygons.map((polygon, polygonIndex) =>
      polygon.map((ring, ringIndex) => (
        <polygon
          key={`${feature.properties.name}-${polygonIndex}-${ringIndex}`}
          points={ring.map(([longitude, latitude]) => {
            const [x, y] = projectPoint(longitude, latitude);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          }).join(' ')}
          fill={isSelected ? '#69A37C' : '#EDF1EA'}
          fillOpacity={isSelected ? 0.78 : 0.95}
          stroke={isSelected ? '#14452F' : '#D3DBD1'}
          strokeWidth={isSelected ? 1.2 : 0.45}
        >
          <title>{feature.properties.name}</title>
        </polygon>
      )),
    ).flat();
  });
  return (
    <div className="space-y-5">
      <SectionTitle
        title="India district boundary map"
        subtitle={`District polygons from the supplied NWIC/KMZ boundary data. Green polygons belong to the selected state: ${state}.`}
      />
      {geoError ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
          <p className="font-semibold">Boundary map could not be loaded</p>
          <p className="mt-1 text-xs">{geoError}</p>
        </div>
      ) : (
        <SectionCard
          title={`${state} district boundaries`}
          subtitle={`${districts.length} dataset districts highlighted · ${geoFeatures.length} matching boundary polygons loaded`}
        >
          {geoFeatures.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#707E75]">Loading district boundaries…</p>
          ) : (
            <div className="overflow-hidden rounded-lg border border-[#DFE4DC] bg-[#F8FAF7]">
              <svg
                viewBox="0 0 760 620"
                role="img"
                aria-label={`District boundary map with ${state} districts highlighted`}
                className="h-auto max-h-[620px] w-full"
              >
                {polygonPaths}
              </svg>
            </div>
          )}
        </SectionCard>
      )}
      <SectionCard
        title={`${state} · available districts`}
        subtitle={`${districts.length} districts and ${selected.length.toLocaleString('en-IN')} district-year records in the finalized data.`}
      >
        <div className="flex flex-wrap gap-2">
          {districts.map((name) => (
            <span key={name} className="rounded-full border border-[#DFE4DC] bg-[#FAFBF9] px-3 py-1.5 text-xs text-[#304237]">
              {name}
            </span>
          ))}
        </div>
      </SectionCard>
      <SectionCard
        title="Coverage and descriptive yield by state"
        subtitle="Counts and mean observed district-level yield only; state-level values are not model outputs."
      >
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#E5EAE2] text-left text-[#707E75]">
                <th className="py-2">State</th>
                <th className="py-2 text-right">Districts</th>
                <th className="py-2 text-right">Observations</th>
                <th className="py-2 text-right">Mean observed yield (t/ha)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1EC]">
              {summary.map((row) => (
                <tr key={row.name} className={row.name === state ? 'bg-[#E8F3EC]/60' : ''}>
                  <td className="py-2 font-medium">{row.name}</td>
                  <td className="py-2 text-right font-mono">{row.districts}</td>
                  <td className="py-2 text-right font-mono">{row.observations.toLocaleString('en-IN')}</td>
                  <td className="py-2 text-right font-mono">{fmt(row.meanYield)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}

function DistrictView({ state, district, stateRecords, agriculturalYear }: IndiaViewsProps) {
  const districtRows = stateRecords
    .filter((row) => row.District === district)
    .slice()
    .sort((a, b) => a.Year - b.Year);
  const selected = districtRows.find((row) => row.Agricultural_Year === agriculturalYear);
  const districtMeans = new Map<string, IndiaRecord[]>();
  for (const row of stateRecords.filter((item) => item.Agricultural_Year === agriculturalYear)) {
    const values = districtMeans.get(row.District) ?? [];
    values.push(row);
    districtMeans.set(row.District, values);
  }
  const comparison = [...districtMeans.entries()]
    .map(([name, rows]) => ({
      label: name,
      value: average(rows.map((row) => row.Yield_t_ha)) ?? 0,
      secondaryValue: average(rows.map((row) => row.Predicted_Yield_t_ha ?? NaN)) ?? undefined,
      hint: `${rows.length} observation(s) in ${agriculturalYear}`,
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 15);
  const trend: LineSeries[] = [
    {
      name: 'Observed yield',
      color: '#14452F',
      points: districtRows.map((row) => ({ x: row.Year, y: row.Yield_t_ha })),
    },
    {
      name: 'Random Forest GroupKFold estimate',
      color: '#C4792A',
      dashed: true,
      points: districtRows
        .filter((row) => row.Predicted_Yield_t_ha !== null)
        .map((row) => ({ x: row.Year, y: row.Predicted_Yield_t_ha! })),
    },
  ];
  const residualValues = districtRows
    .map((row) => row.Residual_t_ha)
    .filter((value): value is number => value !== null && Number.isFinite(value));

  return (
    <div className="space-y-5">
      <SectionTitle
        title="District analysis"
        subtitle={`Historical maize yield and available validation estimates for ${district}, ${state}. Missing district-years are left absent.`}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KPICard title="State" value={state} />
        <KPICard title="District" value={district} accent />
        <KPICard title="Agricultural year" value={agriculturalYear || '—'} />
        <KPICard
          title="Historical mean yield"
          value={fmt(average(districtRows.map((row) => row.Yield_t_ha)))}
          unit="t/ha"
          subtitle={`${districtRows.length} observed year(s)`}
        />
      </div>
      {selected && (
        <SectionCard title={`Selected year · ${selected.Agricultural_Year}`} subtitle="Actual yield and GroupKFold estimate are separate recorded values.">
          <div className="grid gap-3 sm:grid-cols-3">
            <ValueTile label="Actual yield" value={fmt(selected.Yield_t_ha)} unit="t/ha" />
            <ValueTile label="Validation estimate" value={fmt(selected.Predicted_Yield_t_ha)} unit="t/ha" />
            <ValueTile label="Residual (actual − estimated)" value={fmt(selected.Residual_t_ha)} unit="t/ha" />
          </div>
        </SectionCard>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        <SectionCard
          title="Residual distribution"
          subtitle="Actual yield minus Random Forest GroupKFold estimate. Negative residual means the estimate exceeded the observed yield."
        >
          {residualValues.length > 0 ? (
            <HistogramChart values={residualValues} binCount={12} />
          ) : (
            <p className="py-8 text-center text-xs text-[#707E75]">
              No exported residual values are available for this district.
            </p>
          )}
        </SectionCard>
        <SectionCard
          title="Actual vs validation estimate"
          subtitle="Paired observed and exported validation values for the selected district."
        >
          <ScatterPlotChart
            points={districtRows
              .filter((row) => row.Predicted_Yield_t_ha !== null)
              .map((row) => ({
                x: row.Yield_t_ha,
                y: row.Predicted_Yield_t_ha!,
                district: row.District,
                year: row.Year,
              }))}
            xLabel="Actual yield (t/ha)"
            yLabel="Validation estimate (t/ha)"
            referenceLine="diagonal"
          />
        </SectionCard>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <SectionCard title="Historical district yield trend" subtitle="Actual values and exported Random Forest out-of-fold estimates by agricultural-year start.">
          <TrendLineChart series={trend} yUnit="t/ha" />
        </SectionCard>
        <SectionCard title={`District comparison · ${state}`} subtitle={`Observed yield and available Random Forest validation estimates for ${agriculturalYear}. Districts with no record for this year are omitted.`}>
          <BarComparisonChart data={comparison} unit="t/ha" orientation="horizontal" primaryName="Actual mean" secondaryName="Validation estimate mean" selectedLabel={district} valueDecimals={2} />
        </SectionCard>
      </div>
    </div>
  );
}

function PredictionView({
  bundle,
  state,
  district,
  agriculturalYear,
  activeRecord,
  onYieldScenarioChange,
  onOpenEnvironment,
}: IndiaViewsProps) {
  const [values, setValues] = useState<PredictionInputs | null>(null);
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const futureResult =
    bundle.future?.projections.find(
      (row) =>
        row.State === state &&
        row.District === district &&
        row.Agricultural_Year === agriculturalYear,
    ) ?? null;

  useEffect(() => {
    if (!futureResult) return;
    const environment = bundle.futureEnvironment.features.find(
      (row) =>
        row.State === state &&
        row.District === district &&
        row.Agricultural_Year === agriculturalYear,
    );
    if (!environment) return;
    const values = Object.fromEntries(
      (Object.keys(WEATHER_META) as WeatherFeature[]).map((feature) => [
        feature,
        environment[feature],
      ]),
    ) as PredictionInputs;
    onYieldScenarioChange({
      values,
      predictedYield: futureResult.Baseline_Predicted_Yield_t_ha,
      actualYield: null,
      residual: null,
      state,
      district,
      agriculturalYear,
      modelUsed: futureResult.Model_Used,
      source: 'future-estimate',
    });
  }, [bundle.futureEnvironment.features, futureResult, state, district, agriculturalYear, onYieldScenarioChange]);

  useEffect(() => {
    if (!activeRecord) {
      setValues(null);
      setResult(null);
      return;
    }
    const initial = Object.fromEntries(
      Object.keys(WEATHER_META).map((key) => [key, activeRecord[key as WeatherFeature]]),
    ) as PredictionInputs;
    setValues(initial);
    setResult(null);
    setError(null);
  }, [activeRecord]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!values || !state || !district || !agriculturalYear) {
      setError('Choose a state, district, and available agricultural year before predicting.');
      return;
    }
    const missing = Object.entries(values).find(([, value]) => !Number.isFinite(value));
    if (missing) {
      setError(`Enter a valid number for ${WEATHER_META[missing[0] as WeatherFeature].label}.`);
      return;
    }
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const prediction = await predictIndiaYield(state, district, agriculturalYear, values);
      setResult(prediction);
      onYieldScenarioChange({
        values: { ...values },
        predictedYield: prediction.predicted_yield,
        actualYield: prediction.actual_yield,
        residual: prediction.difference,
        state,
        district,
        agriculturalYear,
        modelUsed: prediction.model_used,
        source: 'historical-manual',
      });
    } catch (predictError) {
      setError(predictError instanceof Error ? predictError.message : 'Model prediction failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title="District yield prediction"
        subtitle={
          futureResult
            ? 'Displays a generated result from the exported Random Forest pipeline. These values are not observed yields.'
            : 'Runs the exported Random Forest pipeline with its exact 15-feature schema. Historical values and future estimates are labelled separately.'
        }
      />
      {futureResult ? (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(300px,0.7fr)]">
          <SectionCard
            title={`${district}, ${state} · ${agriculturalYear}`}
            subtitle={futureResult.Output_Type}
          >
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950">
              <strong>Not an observed or accuracy-tested yield.</strong> Environmental features
              are generated from the district's 2012–2022 historical mean/trend baseline.
              No 2023–2030 actual yield labels are used to calculate R², RMSE or MAE.
            </div>
            {futureResult.Year >= 2027 ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {[
                  ['Baseline projection', futureResult.Baseline_Predicted_Yield_t_ha],
                  ['Dry-rainfall scenario', futureResult.Dry_Scenario_Predicted_Yield_t_ha],
                  ['Wet-rainfall scenario', futureResult.Wet_Scenario_Predicted_Yield_t_ha],
                ].map(([label, value]) => (
                  <div key={String(label)} className="rounded-lg border border-[#E5EAE2] bg-[#FAFBF9] p-4">
                    <p className="text-[11px] text-[#707E75]">{String(label)}</p>
                    <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#14452F]">
                      {fmt(Number(value))} <span className="text-xs font-normal text-[#707E75]">t/ha</span>
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-4 rounded-lg border border-[#B9DBC5] bg-[#E8F3EC] p-5">
                <p className="text-xs font-medium text-[#4F5D54]">Estimated yield</p>
                <p className="mt-2 font-mono text-4xl font-semibold tabular-nums text-[#14452F]">
                  {fmt(futureResult.Baseline_Predicted_Yield_t_ha)}
                  <span className="ml-2 text-base font-normal text-[#707E75]">t/ha</span>
                </p>
                <p className="mt-2 text-xs text-[#707E75]">
                  Not an observed yield or accuracy-tested result.
                </p>
              </div>
            )}
          </SectionCard>
          <SectionCard
            title="Estimation method"
            subtitle="Transparent assumptions for this generated result."
            action={
              <button
                type="button"
                onClick={onOpenEnvironment}
                className="h-8 rounded-lg border border-[#CFD8CB] bg-white px-3 text-[11px] font-semibold text-[#14452F] hover:bg-[#EEF1EC]"
              >
                View linked environment
              </button>
            }
          >
            <dl className="space-y-3 text-xs text-[#4F5D54]">
              <div>
                <dt className="text-[#707E75]">Historical cutoff</dt>
                <dd className="mt-1 font-semibold text-[#18221C]">2022</dd>
              </div>
              <div>
                <dt className="text-[#707E75]">Feature method</dt>
                <dd className="mt-1 leading-relaxed">
                  60% trailing five-year mean and 40% linear trend, clipped to the district's observed 2012–2022 range.
                </dd>
              </div>
              <div>
                <dt className="text-[#707E75]">2027–2030 rainfall scenarios</dt>
                <dd className="mt-1 leading-relaxed">
                  ±0.5 district historical rainfall standard deviations; all other features remain at baseline.
                </dd>
              </div>
            </dl>
          </SectionCard>
        </div>
      ) : !activeRecord || !values ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
          No record is available for this state, district and agricultural year combination.
        </div>
      ) : (
        <form onSubmit={submit} className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(300px,0.7fr)]">
          <SectionCard
            title={`${district}, ${state} · ${agriculturalYear}`}
            subtitle="Inputs are synchronized with the Environmental Analysis page and may be edited for a what-if estimate."
            action={
              <button
                type="button"
                onClick={() => {
                  if (!activeRecord) return;
                  setValues(Object.fromEntries(
                    Object.keys(WEATHER_META).map((key) => [
                      key,
                      activeRecord[key as WeatherFeature],
                    ]),
                  ) as PredictionInputs);
                  setResult(null);
                  setError(null);
                }}
                className="h-8 rounded-lg border border-[#CFD8CB] bg-white px-3 text-[11px] font-semibold text-[#14452F] hover:bg-[#EEF1EC]"
              >
                Reset to Environmental Analysis
              </button>
            }
          >
            <div className="mb-4 grid grid-cols-2 gap-3 rounded-lg bg-[#FAFBF9] p-3 text-xs">
              <span><span className="text-[#707E75]">State</span><strong className="ml-2">{state}</strong></span>
              <span><span className="text-[#707E75]">District</span><strong className="ml-2">{district}</strong></span>
              <span><span className="text-[#707E75]">Agricultural year</span><strong className="ml-2">{agriculturalYear}</strong></span>
              <span><span className="text-[#707E75]">Model</span><strong className="ml-2">Random Forest</strong></span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {(Object.keys(WEATHER_META) as WeatherFeature[]).map((feature) => (
                <label key={feature} className="text-xs font-medium text-[#304237]">
                  {WEATHER_META[feature].label} <span className="text-[#707E75]">({WEATHER_META[feature].unit})</span>
                  <span className="mt-1 block font-mono text-[10px] text-[#707E75]">{feature}</span>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={
                      Number.isFinite(values[feature])
                        ? Number(values[feature].toFixed(2))
                        : ''
                    }
                    onChange={(event) => {
                      const value = event.target.value === '' ? NaN : Number(event.target.value);
                      setValues((current) => current ? { ...current, [feature]: value } : current);
                    }}
                    className="mt-1 h-9 w-full rounded-lg border border-[#CFD8CB] bg-white px-2.5 text-sm font-normal text-[#18221C]"
                  />
                </label>
              ))}
            </div>
            {error && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">{error}</p>}
            <button type="submit" disabled={busy} className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-[#14452F] px-4 text-xs font-semibold text-white hover:bg-[#0F3524] disabled:opacity-60">
              <Sprout className="h-4 w-4" />
              {busy ? 'Running trained model…' : 'Predict maize yield'}
            </button>
          </SectionCard>
          <SectionCard
            title="Prediction result"
            subtitle="Output comes directly from the loaded serialized model."
            action={
              result ? (
                <button
                  type="button"
                  onClick={onOpenEnvironment}
                  className="h-8 rounded-lg border border-[#CFD8CB] bg-white px-3 text-[11px] font-semibold text-[#14452F] hover:bg-[#EEF1EC]"
                >
                  View linked environment
                </button>
              ) : undefined
            }
          >
            {busy ? (
              <p className="py-8 text-center text-sm text-[#4F5D54]">Waiting for model inference…</p>
            ) : result ? (
              <div>
                <p className="text-xs text-[#4F5D54]">{result.district}, {result.state} · {result.agricultural_year}</p>
                <p className="mt-3 font-mono text-4xl font-semibold text-[#14452F]">{fmt(result.predicted_yield)} <span className="text-base">t/ha</span></p>
                <div className="mt-5 space-y-3 border-t border-[#E5EAE2] pt-4 text-xs">
                  <p className="flex justify-between gap-3"><span>Observed yield</span><strong>{fmt(result.actual_yield)} t/ha</strong></p>
                  <p className="flex justify-between gap-3"><span>Predicted − actual</span><strong>{fmt(result.difference)} t/ha</strong></p>
                  <p className="flex justify-between gap-3"><span>Model</span><strong>{result.model_used}</strong></p>
                  <p className="leading-relaxed text-[#707E75]">{result.message}</p>
                </div>
              </div>
            ) : (
              <p className="py-8 text-center text-sm text-[#707E75]">Submit the selected weather inputs to request a trained-model prediction.</p>
            )}
          </SectionCard>
        </form>
      )}
    </div>
  );
}

function pearson(x: number[], y: number[]): number | null {
  const pairs = x.map((value, index) => [value, y[index]] as const).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
  if (pairs.length < 2) return null;
  const xMean = average(pairs.map(([value]) => value))!;
  const yMean = average(pairs.map(([, value]) => value))!;
  const numerator = pairs.reduce((sum, [a, b]) => sum + (a - xMean) * (b - yMean), 0);
  const xSum = pairs.reduce((sum, [a]) => sum + (a - xMean) ** 2, 0);
  const ySum = pairs.reduce((sum, [, b]) => sum + (b - yMean) ** 2, 0);
  return xSum && ySum ? numerator / Math.sqrt(xSum * ySum) : null;
}

function EnvironmentView({
  bundle,
  state,
  stateRecords,
  activeRecord,
  district,
  agriculturalYear,
  yieldScenario,
}: IndiaViewsProps) {
  const districtRows = stateRecords.filter((row) => row.District === district);
  const selectedFutureEnvironment =
    Number(agriculturalYear.slice(0, 4)) >= 2023
      ? bundle.futureEnvironment.features.find(
          (row) =>
            row.State === state &&
            row.District === district &&
            row.Agricultural_Year === agriculturalYear,
        ) ?? null
      : null;
  const byYear = new Map<string, IndiaRecord[]>();
  for (const row of districtRows) {
    const values = byYear.get(row.Agricultural_Year) ?? [];
    values.push(row);
    byYear.set(row.Agricultural_Year, values);
  }
  const annualMeans = [...byYear.entries()].sort(([a], [b]) => a.localeCompare(b));
  const temperatureTrend: LineSeries[] = [
    {
      name: 'Mean temperature',
      color: '#14452F',
      points: annualMeans.map(([year, rows]) => ({
        x: rows[0].Year,
        y: average(rows.map((row) => row.T2M_Mean)) ?? 0,
      })),
    },
    {
      name: 'Daily maximum temperature mean',
      color: '#C4792A',
      points: annualMeans.map(([, rows]) => ({
        x: rows[0].Year,
        y: average(rows.map((row) => row.T2M_Max_Mean)) ?? 0,
      })),
    },
    {
      name: 'Daily minimum temperature mean',
      color: '#5E9873',
      dashed: true,
      points: annualMeans.map(([, rows]) => ({
        x: rows[0].Year,
        y: average(rows.map((row) => row.T2M_Min_Mean)) ?? 0,
      })),
    },
  ];
  const rainfallTrend: LineSeries[] = [
    {
      name: 'Total seasonal rainfall',
      color: '#14452F',
      points: annualMeans.map(([, rows]) => ({
        x: rows[0].Year,
        y: average(rows.map((row) => row.Rainfall_Total)) ?? 0,
      })),
    },
  ];
  const humidityTrend: LineSeries[] = [
    {
      name: 'Mean relative humidity',
      color: '#5E9873',
      points: annualMeans.map(([, rows]) => ({
        x: rows[0].Year,
        y: average(rows.map((row) => row.Humidity_Mean)) ?? 0,
      })),
    },
  ];
  const correlations = (Object.keys(WEATHER_META) as WeatherFeature[])
    .map((feature) => ({
      label: WEATHER_META[feature].label,
      value: pearson(districtRows.map((row) => row[feature]), districtRows.map((row) => row.Yield_t_ha)),
    }))
    .filter((item): item is { label: string; value: number } => item.value !== null)
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  const selectedValues = (Object.keys(WEATHER_META) as WeatherFeature[]).map((feature) => ({
    feature,
    value: (
      yieldScenario &&
      yieldScenario.state === state &&
      yieldScenario.district === district &&
      yieldScenario.agriculturalYear === agriculturalYear
    )
      ? yieldScenario.values[feature]
      : selectedFutureEnvironment
      ? selectedFutureEnvironment[feature]
      : average((activeRecord ? [activeRecord] : districtRows).map((row) => row[feature])),
  }));
  const heatmapFeatures = (Object.keys(WEATHER_META) as WeatherFeature[]).slice(0, 8);
  const heatmapLabels = heatmapFeatures.map((feature) => WEATHER_META[feature].label);
  const heatmapValues = heatmapLabels.map((_, rowIndex) =>
    heatmapLabels.map((__, columnIndex) =>
      pearson(
        districtRows.map((row) => row[heatmapFeatures[rowIndex]]),
        districtRows.map((row) => row[heatmapFeatures[columnIndex]]),
      ) ?? 0,
    ),
  );
  const rainfallPoints = districtRows.map((row) => ({
    x: row.Rainfall_Total,
    y: row.Yield_t_ha,
    district: row.District,
    year: row.Year,
  })).filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y));

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Environmental analysis"
        subtitle={
          selectedFutureEnvironment
            ? `Generated environmental inputs for ${agriculturalYear}. These values are estimates or scenarios, not observed NASA POWER measurements.`
            : `NASA POWER weather summaries for the selected district and available observations. Weather values are extracted at district reference points, not averaged over district polygons.`
        }
      />
      {selectedFutureEnvironment && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950">
          <strong>{selectedFutureEnvironment.Estimate_Type}</strong>. These values originate from
          the future environmental estimation module and are shared with the Yield Prediction page.
        </div>
      )}
      {yieldScenario &&
        yieldScenario.state === state &&
        yieldScenario.district === district &&
        yieldScenario.agriculturalYear === agriculturalYear && (
          <SectionCard
            title={`Linked yield scenario · ${agriculturalYear}`}
            subtitle={`The exact environmental inputs submitted or generated on Yield Prediction are shown below. Model: ${yieldScenario.modelUsed}.`}
          >
            <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
              {bundle.performance.models
                .filter((model) => model.model === yieldScenario.modelUsed)
                .map((model) => (
                  <React.Fragment key={model.model}>
                    <ValueTile label="Project R²" value={model.r2.toFixed(4)} />
                    <ValueTile label="Project RMSE" value={`${model.rmse.toFixed(4)} t/ha`} />
                    <ValueTile label="Project MAE" value={`${model.mae.toFixed(4)} t/ha`} />
                    <ValueTile label="Validation observations" value={model.n_observations.toLocaleString('en-IN')} />
                  </React.Fragment>
                ))}
            </div>
            <div className="grid gap-4 xl:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)]">
              <div className="grid grid-cols-2 gap-3">
                <ValueTile
                  label={yieldScenario.source === 'future-estimate' ? 'Scenario prediction' : 'Predicted yield'}
                  value={fmt(yieldScenario.predictedYield)}
                  unit="t/ha"
                />
                <ValueTile
                  label="Observed yield"
                  value={fmt(yieldScenario.actualYield)}
                  unit="t/ha"
                />
                <ValueTile
                  label="Predicted − observed"
                  value={fmt(yieldScenario.residual)}
                  unit="t/ha"
                />
                <ValueTile
                  label="Actual value status"
                  value={yieldScenario.actualYield === null ? 'Not available' : 'Available'}
                />
              </div>
              <BarComparisonChart
                data={[
                  ...(yieldScenario.actualYield === null
                    ? []
                    : [{ label: 'Observed', value: yieldScenario.actualYield, color: '#14452F' }]),
                  { label: 'Linked prediction', value: yieldScenario.predictedYield, color: '#C4792A' },
                ]}
                unit="t/ha"
                orientation="vertical"
                primaryName="Yield"
                valueDecimals={3}
              />
            </div>
          </SectionCard>
        )}
      <SectionCard
        title={`Weather inputs · ${district}`}
        subtitle={
          selectedFutureEnvironment
            ? `Generated feature values for ${agriculturalYear}; source variables retain their exported column names.`
            : `Observed exported values for ${agriculturalYear}; source variables retain their exported column names.`
        }
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {selectedValues.map(({ feature, value }) => (
            <div key={feature} className="rounded-lg border border-[#E5EAE2] bg-[#FAFBF9] p-3">
              <p className="text-[11px] text-[#707E75]">{WEATHER_META[feature].label}</p>
              <p className="mt-1 font-mono text-lg font-semibold">{fmt(value)} <span className="text-[10px] font-normal text-[#707E75]">{WEATHER_META[feature].unit}</span></p>
              <p className="mt-1 truncate font-mono text-[10px] text-[#707E75]">{feature}</p>
            </div>
          ))}
        </div>
      </SectionCard>
      <div className="grid gap-5 xl:grid-cols-2">
        <SectionCard title="Temperature trends" subtitle="Mean, daily maximum mean and daily minimum mean temperature by agricultural year.">
          <TrendLineChart series={temperatureTrend} yUnit="°C" />
        </SectionCard>
        <SectionCard title="Seasonal rainfall trend" subtitle="Total June–October rainfall from the exported dataset.">
          <TrendLineChart series={rainfallTrend} yUnit="mm" />
        </SectionCard>
        <SectionCard title="Humidity by agricultural year" subtitle="Mean relative humidity from NASA POWER reference-point weather observations.">
          <TrendLineChart series={humidityTrend} yUnit="%" />
        </SectionCard>
        <SectionCard title="Weather–yield correlation" subtitle="Pearson correlation describes association in the filtered records; it does not establish causation.">
          <BarComparisonChart data={correlations.map((item) => ({ label: item.label, value: item.value, color: item.value >= 0 ? '#14452F' : '#C4792A' }))} orientation="horizontal" primaryName="Pearson r" valueDecimals={3} />
          {districtRows.length < 2 && <p className="mt-2 text-xs text-[#707E75]">Fewer than two historical observations are available for this district, so correlations cannot be calculated.</p>}
        </SectionCard>
        <SectionCard title="Rainfall sensitivity" subtitle="Seasonal rainfall versus observed district maize yield. This is descriptive, not a causal or projected scenario.">
          <ScatterPlotChart
            points={rainfallPoints}
            xLabel="Seasonal rainfall (mm)"
            yLabel="Observed yield (t/ha)"
            referenceLine="zero"
          />
        </SectionCard>
      </div>
      {districtRows.length >= 2 && (
        <SectionCard title="Environmental correlation matrix" subtitle="Pearson correlations among eight exported environmental inputs in the selected district records.">
          <CorrelationHeatmap labels={heatmapLabels} values={heatmapValues} />
        </SectionCard>
      )}
      <SectionCard title="Temperature and rainfall by season" subtitle="Actual exported weather features; no measurements are interpolated.">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead><tr className="border-b border-[#E5EAE2] text-left text-[#707E75]"><th className="py-2">Agricultural year</th><th className="py-2 text-right">Mean temp (°C)</th><th className="py-2 text-right">Max temp mean (°C)</th><th className="py-2 text-right">Min temp mean (°C)</th><th className="py-2 text-right">Rainfall (mm)</th><th className="py-2 text-right">Humidity (%)</th></tr></thead>
            <tbody className="divide-y divide-[#EEF1EC]">
              {annualMeans.map(([year, rows]) => (
                <tr key={year}><td className="py-2">{year}</td><td className="py-2 text-right font-mono">{fmt(average(rows.map((row) => row.T2M_Mean)))}</td><td className="py-2 text-right font-mono">{fmt(average(rows.map((row) => row.T2M_Max_Mean)))}</td><td className="py-2 text-right font-mono">{fmt(average(rows.map((row) => row.T2M_Min_Mean)))}</td><td className="py-2 text-right font-mono">{fmt(average(rows.map((row) => row.Rainfall_Total)))}</td><td className="py-2 text-right font-mono">{fmt(average(rows.map((row) => row.Humidity_Mean)))}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}

function PerformanceView({ performance }: { performance: IndiaDataBundle['performance'] }) {
  const models: ModelEvaluation[] = performance.models;
  return (
    <div className="space-y-5">
      <SectionTitle title="Model performance" subtitle="Evaluation values are read directly from the supplied model_evaluation.csv; larger R² and smaller RMSE/MAE indicate better performance." />
      <div className="rounded-xl border border-[#B9DBC5] bg-[#E8F3EC] p-4 text-xs leading-relaxed text-[#14452F]">
        <strong>Validation protocol: {performance.evaluation_protocol}.</strong> These scores describe GroupKFold validation by State-District. They are not chronological holdout scores.
        {performance.chronological_validation_available
          ? ' Separate chronological evaluation data are available.'
          : ' No separate 2012–2019 train / 2020–2022 test metrics were included in the supplied files.'}
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        <SectionCard title="RMSE and MAE by model" subtitle="Lower error is better · tonnes/hectare.">
          <BarComparisonChart data={models.map((model) => ({ label: model.model, value: model.rmse, secondaryValue: model.mae, hint: `Rank #${model.rank}` }))} unit="t/ha" orientation="vertical" primaryName="RMSE" secondaryName="MAE" valueDecimals={3} />
        </SectionCard>
        <SectionCard title="R² comparison" subtitle="Higher R² is better.">
          <BarComparisonChart data={models.map((model) => ({ label: model.model, value: model.r2, hint: `${model.n_observations.toLocaleString('en-IN')} observations`, color: model.rank === 1 ? '#14452F' : '#5E9873' }))} orientation="vertical" primaryName="R²" valueDecimals={3} />
        </SectionCard>
      </div>
      <SectionCard title={`Best evaluated model · ${performance.best_model ?? '—'}`} subtitle="The provided serialized production pipeline is the Random Forest pipeline.">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead><tr className="border-b border-[#E5EAE2] text-left text-[#707E75]"><th className="py-2">Rank</th><th className="py-2">Model</th><th className="py-2 text-right">R²</th><th className="py-2 text-right">RMSE (t/ha)</th><th className="py-2 text-right">MAE (t/ha)</th><th className="py-2 text-right">Observations</th></tr></thead>
            <tbody className="divide-y divide-[#EEF1EC]">{models.map((model) => <tr key={model.model}><td className="py-2 font-mono">#{model.rank}</td><td className="py-2 font-medium">{model.model}</td><td className="py-2 text-right font-mono">{model.r2.toFixed(4)}</td><td className="py-2 text-right font-mono">{model.rmse.toFixed(4)}</td><td className="py-2 text-right font-mono">{model.mae.toFixed(4)}</td><td className="py-2 text-right font-mono">{model.n_observations.toLocaleString('en-IN')}</td></tr>)}</tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}

function HistoricalView({ bundle, state, district, agriculturalYear }: IndiaViewsProps) {
  const [query, setQuery] = useState('');
  const rows = useMemo(
    () => bundle.records.filter((row) =>
      row.State === state &&
      row.Agricultural_Year === agriculturalYear &&
      (!query || row.District.toLowerCase().includes(query.toLowerCase())),
    ),
    [bundle.records, state, agriculturalYear, query],
  );
  const downloadCsv = () => {
    const columns = ['State', 'District', 'Agricultural_Year', 'Year', 'Area_ha', 'Production_tonnes', 'Yield_t_ha', 'Predicted_Yield_t_ha', ...Object.keys(WEATHER_META)];
    const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const csv = [columns.join(','), ...rows.map((row) => columns.map((column) => escape(row[column as keyof IndiaRecord])).join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `india_maize_${state.replace(/\s+/g, '_')}_${agriculturalYear}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="space-y-5">
      <SectionTitle title="Historical district-year data" subtitle="Records shown are filtered to the selected state and agricultural year; search within that filtered set by district." />
      <SectionCard title={`${state} · ${agriculturalYear}`} subtitle={`${rows.length} matching observation(s).`}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search districts" placeholder="Search district" className="h-9 w-full max-w-xs rounded-lg border border-[#CFD8CB] px-3 text-xs" />
          <button type="button" onClick={downloadCsv} disabled={rows.length === 0} className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#CFD8CB] px-3 text-xs font-medium text-[#14452F] disabled:opacity-50"><Download className="h-3.5 w-3.5" />Download filtered CSV</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-xs">
            <thead><tr className="border-b border-[#E5EAE2] text-left text-[#707E75]"><th className="py-2">State</th><th className="py-2">District</th><th className="py-2">Agricultural year</th><th className="py-2 text-right">Area (ha)</th><th className="py-2 text-right">Production (t)</th><th className="py-2 text-right">Actual yield (t/ha)</th><th className="py-2 text-right">RF GroupKFold estimate (t/ha)</th>{(Object.keys(WEATHER_META) as WeatherFeature[]).slice(0, 4).map((feature) => <th key={feature} className="py-2 text-right">{feature}</th>)}</tr></thead>
            <tbody className="divide-y divide-[#EEF1EC]">
              {rows.slice(0, 100).map((row) => <tr key={`${row.State}-${row.District}-${row.Year}`} className={row.District === district ? 'bg-[#E8F3EC]/40' : ''}><td className="py-2">{row.State}</td><td className="py-2 font-medium">{row.District}</td><td className="py-2">{row.Agricultural_Year}</td><td className="py-2 text-right font-mono">{fmt(row.Area_ha, 0)}</td><td className="py-2 text-right font-mono">{fmt(row.Production_tonnes, 0)}</td><td className="py-2 text-right font-mono">{fmt(row.Yield_t_ha)}</td><td className="py-2 text-right font-mono">{fmt(row.Predicted_Yield_t_ha)}</td>{(Object.keys(WEATHER_META) as WeatherFeature[]).slice(0, 4).map((feature) => <td key={feature} className="py-2 text-right font-mono">{fmt(row[feature])}</td>)}</tr>)}
            </tbody>
          </table>
        </div>
        {rows.length > 100 && <p className="mt-3 text-xs text-[#707E75]">Showing the first 100 rows. Download filtered CSV for all {rows.length} records.</p>}
        {rows.length === 0 && <p className="py-6 text-center text-xs text-[#707E75]">No observations match the current filters.</p>}
      </SectionCard>
    </div>
  );
}

function AboutView({ bundle }: { bundle: IndiaDataBundle }) {
  const limitations = [
    'Weather values are extracted at geocoded district reference points, not averaged over district polygons.',
    'Weather alone does not capture all agronomic factors, including irrigation, cultivars, and management practices.',
    'Weather–yield correlation measures association and does not establish causation.',
    'GroupKFold and chronological holdout evaluate different forms of generalization; only GroupKFold results were supplied.',
    'A district/state GeoJSON boundary layer was not supplied, so the app does not draw map boundaries.',
    'The production pipeline is Random Forest; only its GroupKFold district-year predictions are present in the prediction export.',
  ];
  return (
    <div className="space-y-5">
      <SectionTitle title="About this project" subtitle="India District-Wise Kharif Maize Yield Prediction" />
      <SectionCard title="Study design" subtitle={bundle.overview.project_name}>
        <dl className="grid gap-4 text-xs sm:grid-cols-2">
          <div><dt className="text-[#707E75]">Study period</dt><dd className="mt-1 font-semibold">{bundle.overview.study_period}</dd></div>
          <div><dt className="text-[#707E75]">Crop and season</dt><dd className="mt-1 font-semibold">Kharif maize · June–October weather period</dd></div>
          <div><dt className="text-[#707E75]">Target</dt><dd className="mt-1 font-semibold">District yield · {bundle.overview.target_variable} (t/ha)</dd></div>
          <div><dt className="text-[#707E75]">Yield calculation</dt><dd className="mt-1 font-semibold">District production ÷ district area</dd></div>
          <div><dt className="text-[#707E75]">Data sources</dt><dd className="mt-1 font-semibold">District-level agricultural area and production; NASA POWER environmental and weather data</dd></div>
          <div><dt className="text-[#707E75]">Validation</dt><dd className="mt-1 font-semibold">{bundle.overview.validation_method}</dd></div>
          <div><dt className="text-[#707E75]">Production model</dt><dd className="mt-1 font-semibold">Serialized Random Forest pipeline with 15 verified input features</dd></div>
          <div><dt className="text-[#707E75]">Coverage</dt><dd className="mt-1 font-semibold">{bundle.overview.total_states} states · {bundle.overview.total_districts} state–district pairs · {bundle.overview.total_observations.toLocaleString('en-IN')} records</dd></div>
        </dl>
        <p className="mt-5 border-t border-[#E5EAE2] pt-4 text-xs leading-relaxed text-[#4F5D54]">
          The project analyzes associations between environmental conditions and district-level maize yield, and provides a trained-model prediction interface using the exported pipeline.
        </p>
      </SectionCard>
      <SectionCard title="Interpretation and data limitations" subtitle="These constraints apply to model results and dashboard summaries.">
        <ul className="space-y-2 text-xs leading-relaxed text-[#4F5D54]">{limitations.map((item) => <li key={item} className="flex gap-2"><AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B7791F]" /><span>{item}</span></li>)}</ul>
      </SectionCard>
    </div>
  );
}

export const IndiaViews: React.FC<IndiaViewsProps> = (props) => {
  switch (props.section) {
    case 'dashboard':
      return <DashboardView {...props} />;
    case 'map':
      return <MapView {...props} />;
    case 'district':
      return <DistrictView {...props} />;
    case 'prediction':
      return <PredictionView {...props} />;
    case 'environment':
      return <EnvironmentView {...props} />;
    case 'performance':
      return <PerformanceView performance={props.bundle.performance} />;
    case 'history':
      return <HistoricalView {...props} />;
    case 'about':
      return <AboutView bundle={props.bundle} />;
  }
};
