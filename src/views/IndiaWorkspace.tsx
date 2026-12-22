import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  CloudSun,
  Database,
  Map,
  MapPinned,
  Sprout,
  TableProperties,
  Wheat,
} from 'lucide-react';
import { fetchIndiaData } from '../services/indiaApi';
import {
  IndiaDataBundle,
  IndiaRecord,
  WorkspaceSection,
} from '../types/indiaAgriculture';
import { IndiaViews } from './IndiaViews';

const NAV_ITEMS: Array<{
  id: WorkspaceSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
  { id: 'map', label: 'India Map', icon: Map },
  { id: 'district', label: 'District Analysis', icon: MapPinned },
  { id: 'prediction', label: 'Yield Prediction', icon: Sprout },
  { id: 'environment', label: 'Environmental Analysis', icon: CloudSun },
  { id: 'performance', label: 'Model Performance', icon: Activity },
  { id: 'history', label: 'Historical Data', icon: TableProperties },
  { id: 'about', label: 'About Project', icon: BookOpen },
];

export const IndiaWorkspace: React.FC = () => {
  const [bundle, setBundle] = useState<IndiaDataBundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState<WorkspaceSection>('dashboard');
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [agriculturalYear, setAgriculturalYear] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await fetchIndiaData();
      setBundle(next);
      setState((current) =>
        next.overview.states.includes(current) ? current : next.overview.states[0] ?? '',
      );
      setLoading(false);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load India dataset.');
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const stateRecords = useMemo(
    () => bundle?.records.filter((record) => record.State === state) ?? [],
    [bundle, state],
  );
  const districts = useMemo(
    () => [...new Set(stateRecords.map((record) => record.District))].sort(),
    [stateRecords],
  );
  const districtRecords = useMemo(
    () => stateRecords.filter((record) => record.District === district),
    [stateRecords, district],
  );
  const years = useMemo(
    () => {
      const historicalYears = districtRecords.map((record) => record.Agricultural_Year);
      const futureYears =
        bundle?.future?.projections
          .filter(
            (record) =>
              record.State === state &&
              record.District === district,
          )
          .map((record) => record.Agricultural_Year) ?? [];
      return [...new Set([...historicalYears, ...futureYears])].sort((a, b) =>
        a.localeCompare(b),
      );
    },
    [districtRecords, bundle, state, district],
  );
  const visibleRecords = useMemo(
    () =>
      stateRecords.filter(
        (record) =>
          (!district || record.District === district) &&
          (!agriculturalYear || record.Agricultural_Year === agriculturalYear),
      ),
    [stateRecords, district, agriculturalYear],
  );
  const activeRecord: IndiaRecord | null =
    visibleRecords.find(
      (record) =>
        record.District === district &&
        record.Agricultural_Year === agriculturalYear,
    ) ??
    visibleRecords.find((record) => record.District === district) ??
    null;

  useEffect(() => {
    if (districts.length > 0 && !districts.includes(district)) {
      setDistrict(districts[0]);
    }
  }, [districts, district]);

  useEffect(() => {
    if (agriculturalYear === '' && districtRecords.length > 0) {
      const latestHistoricalYear = [...new Set(
        districtRecords.map((record) => record.Agricultural_Year),
      )].sort((a, b) => a.localeCompare(b)).at(-1);
      if (latestHistoricalYear) setAgriculturalYear(latestHistoricalYear);
    }
  }, [districtRecords, agriculturalYear]);

  const handleStateChange = (nextState: string) => {
    const nextDistricts = [
      ...new Set(
        (bundle?.records ?? [])
          .filter((record) => record.State === nextState)
          .map((record) => record.District),
      ),
    ].sort();
    setState(nextState);
    setDistrict(nextDistricts[0] ?? '');
    setAgriculturalYear('');
  };

  const handleDistrictChange = (nextDistrict: string) => {
    setDistrict(nextDistrict);
    const availableYears = stateRecords
      .filter((record) => record.District === nextDistrict)
      .map((record) => record.Agricultural_Year)
      .sort((a, b) => a.localeCompare(b));
    setAgriculturalYear(availableYears[availableYears.length - 1] ?? '');
  };

  return (
    <div className="min-h-screen bg-[#F6F7F4] text-[#18221C] lg:flex">
      <aside className="border-b border-[#DFE4DC] bg-white lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
        <div className="flex items-center gap-3 border-b border-[#DFE4DC] px-5 py-5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#14452F] text-white">
            <Wheat className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-bold">India Maize</p>
            <p className="text-xs text-[#707E75]">Yield Intelligence</p>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto p-3 lg:block lg:space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs font-medium transition-colors lg:w-full ${
                  active
                    ? 'bg-[#14452F] text-white'
                    : 'text-[#304237] hover:bg-[#EEF1EC]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="hidden border-t border-[#DFE4DC] px-5 py-4 text-[11px] leading-relaxed text-[#707E75] lg:block">
          Kharif maize · June–October
          <br />
          Yield in tonnes/hectare
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <header className="border-b border-[#DFE4DC] bg-white px-4 py-4 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-[1500px] flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#538062]">
                India · Kharif Maize · {bundle?.overview.study_period ?? '2012–13 to 2022–23'}
              </p>
              <h1 className="mt-1 text-lg font-bold tracking-tight sm:text-xl">
                INDIA DISTRICT-WISE KHARIF MAIZE YIELD PREDICTION
              </h1>
              <p className="mt-1 text-xs text-[#4F5D54]">
                An environmental and machine learning-based decision support system for
                district-level yield analysis.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 xl:min-w-[520px]">
              <label className="text-[11px] font-medium text-[#4F5D54]">
                State
                <select
                  aria-label="Select state"
                  value={state}
                  onChange={(event) => handleStateChange(event.target.value)}
                  disabled={!bundle}
                  className="mt-1 h-9 w-full rounded-lg border border-[#CFD8CB] bg-[#FAFBF9] px-2.5 text-xs text-[#18221C]"
                >
                  {bundle?.overview.states.map((name) => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
              </label>
              <label className="text-[11px] font-medium text-[#4F5D54]">
                District
                <select
                  aria-label="Select district"
                  value={district}
                  onChange={(event) => handleDistrictChange(event.target.value)}
                  disabled={districts.length === 0}
                  className="mt-1 h-9 w-full rounded-lg border border-[#CFD8CB] bg-[#FAFBF9] px-2.5 text-xs text-[#18221C]"
                >
                  {districts.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </label>
              <label className="text-[11px] font-medium text-[#4F5D54]">
                Agricultural year
                <select
                  aria-label="Select agricultural year"
                  value={agriculturalYear}
                  onChange={(event) => setAgriculturalYear(event.target.value)}
                  disabled={years.length === 0}
                  className="mt-1 h-9 w-full rounded-lg border border-[#CFD8CB] bg-[#FAFBF9] px-2.5 text-xs text-[#18221C]"
                >
                  {years.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </label>
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-[1500px] p-4 sm:p-6 lg:p-8">
          {loading && (
            <div className="rounded-xl border border-[#DFE4DC] bg-white p-8 text-center text-sm text-[#4F5D54]">
              <Database className="mx-auto mb-3 h-6 w-6 text-[#14452F]" />
              Loading the finalized India dataset and model evaluation…
            </div>
          )}
          {error && !loading && (
            <div role="alert" className="rounded-xl border border-red-200 bg-white p-6">
              <h2 className="font-semibold text-red-800">India data backend unavailable</h2>
              <p className="mt-2 text-sm text-[#4F5D54]">{error}</p>
              <p className="mt-2 text-xs text-[#707E75]">
                Start the FastAPI service from the project’s backend folder, then retry.
              </p>
              <button
                type="button"
                onClick={() => void loadData()}
                className="mt-4 rounded-lg bg-[#14452F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3524]"
              >
                Retry connection
              </button>
            </div>
          )}
          {!loading && !error && bundle && (
            <IndiaViews
              bundle={bundle}
              section={section}
              state={state}
              district={district}
              agriculturalYear={agriculturalYear}
              records={visibleRecords}
              stateRecords={stateRecords}
              districts={districts}
              years={years}
              activeRecord={activeRecord}
            />
          )}
        </div>
        <footer className="border-t border-[#DFE4DC] bg-white px-4 py-4 text-center text-[11px] text-[#707E75]">
          India District-Wise Kharif Maize Yield Prediction · NASA POWER weather period:
          June–October · Target: Yield_t_ha (t/ha)
        </footer>
      </main>
    </div>
  );
};
