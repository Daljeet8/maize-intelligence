import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  CloudSun,
  Map,
  MapPinned,
  Sprout,
  TableProperties,
  Wheat,
  X,
} from 'lucide-react';
import { fetchIndiaData } from '../services/indiaApi';
import {
  IndiaDataBundle,
  IndiaRecord,
  WorkspaceSection,
  YieldScenario,
} from '../types/indiaAgriculture';
import { IndiaViews } from './IndiaViews';

const NAV_ITEMS: Array<{
  id: WorkspaceSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: BarChart3, description: 'Research overview and key yield indicators' },
  { id: 'map', label: 'India Map', icon: Map, description: 'District boundary coverage and geography' },
  { id: 'district', label: 'District Analysis', icon: MapPinned, description: 'Observed and validation yield trends by district' },
  { id: 'prediction', label: 'Yield Prediction', icon: Sprout, description: 'Run or view the labelled maize yield result' },
  { id: 'environment', label: 'Environmental Analysis', icon: CloudSun, description: 'Weather variables and correlation analysis' },
  { id: 'performance', label: 'Model Performance', icon: Activity, description: 'Cross-validation model metrics and comparison' },
  { id: 'history', label: 'Historical Data', icon: TableProperties, description: 'Search, inspect and download district records' },
  { id: 'about', label: 'About Project', icon: BookOpen, description: 'Research scope, methodology and limitations' },
];

export const IndiaWorkspace: React.FC = () => {
  const [bundle, setBundle] = useState<IndiaDataBundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState<WorkspaceSection>('dashboard');
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [agriculturalYear, setAgriculturalYear] = useState('');
  const [methodologyOpen, setMethodologyOpen] = useState(false);
  const [yieldScenario, setYieldScenario] = useState<YieldScenario | null>(null);
  const activeNavigation = NAV_ITEMS.find((item) => item.id === section) ?? NAV_ITEMS[0];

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

  useEffect(() => {
    if (!methodologyOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMethodologyOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [methodologyOpen]);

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
      <aside className="sticky top-0 z-40 border-b border-[#DFE4DC] bg-white lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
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
            <button
              type="button"
              onClick={() => setMethodologyOpen(true)}
              className="inline-flex h-9 items-center justify-center rounded-lg border border-[#CFD8CB] bg-white px-3 text-xs font-semibold text-[#14452F] transition-colors hover:bg-[#EEF1EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14452F]"
              aria-haspopup="dialog"
            >
              Methodology
            </button>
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
          <nav
            aria-label="Breadcrumb"
            className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-[#707E75]"
          >
            <span>Research workspace</span>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-[#304237]">{activeNavigation.label}</span>
            {state && (
              <>
                <span aria-hidden="true">/</span>
                <span>{state}</span>
              </>
            )}
            {district && (
              <>
                <span aria-hidden="true">/</span>
                <span>{district}</span>
              </>
            )}
          </nav>
          <div className="mb-5 border-l-2 border-[#6B9C7B] pl-3">
            <p className="text-sm font-semibold text-[#18221C]">{activeNavigation.label}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[#707E75]">
              {activeNavigation.description}
            </p>
          </div>
          {loading && (
            <div
              className="grid gap-4"
              role="status"
              aria-live="polite"
              aria-label="Loading finalized India dataset"
            >
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                {Array.from({ length: 6 }).map((_, index) => (
                  <div key={index} className="h-24 animate-pulse rounded-xl border border-[#DFE4DC] bg-white">
                    <div className="m-4 h-3 w-1/2 rounded bg-[#EEF1EC]" />
                    <div className="mx-4 h-7 w-2/3 rounded bg-[#EEF1EC]" />
                  </div>
                ))}
              </div>
              <div className="h-64 animate-pulse rounded-xl border border-[#DFE4DC] bg-white" />
              <p className="sr-only">Loading the finalized India dataset and model evaluation.</p>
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
              yieldScenario={yieldScenario}
              onYieldScenarioChange={setYieldScenario}
              onOpenEnvironment={() => setSection('environment')}
            />
          )}
        </div>
        <footer className="border-t border-[#DFE4DC] bg-white px-4 py-4 text-center text-[11px] text-[#707E75]">
          India District-Wise Kharif Maize Yield Prediction · NASA POWER weather period:
          June–October · Target: Yield_t_ha (t/ha)
        </footer>
      </main>
      {methodologyOpen && (
        <div className="fixed inset-0 z-[70] flex justify-end" role="presentation">
          <button
            type="button"
            aria-label="Close methodology panel"
            className="absolute inset-0 bg-[#18221C]/35"
            onClick={() => setMethodologyOpen(false)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="methodology-title"
            className="relative z-10 h-full w-full max-w-md overflow-y-auto bg-white p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#DFE4DC] pb-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#538062]">Research notes</p>
                <h2 id="methodology-title" className="mt-1 text-lg font-semibold text-[#18221C]">Methodology</h2>
              </div>
              <button
                type="button"
                onClick={() => setMethodologyOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#CFD8CB] text-[#4F5D54] hover:bg-[#EEF1EC]"
                aria-label="Close methodology panel"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-5 space-y-5 text-xs leading-relaxed text-[#4F5D54]">
              <section>
                <h3 className="font-semibold text-[#18221C]">Validation protocol</h3>
                <p className="mt-1">GroupKFold by State-District. Metrics in this project describe cross-validation, not chronological future accuracy.</p>
              </section>
              <section>
                <h3 className="font-semibold text-[#18221C]">Model features</h3>
                <p className="mt-1">The preserved pipeline uses State and District plus 13 NASA POWER seasonal weather features.</p>
              </section>
              <section>
                <h3 className="font-semibold text-[#18221C]">Units</h3>
                <p className="mt-1">Yield is reported in tonnes per hectare (t/ha). Rainfall is in millimetres and temperature in degrees Celsius.</p>
              </section>
              <section>
                <h3 className="font-semibold text-[#18221C]">Future estimates</h3>
                <p className="mt-1">2023–2026 values are labelled estimates using generated environmental inputs. 2027–2030 values are scenario-based projections.</p>
              </section>
              <section>
                <h3 className="font-semibold text-[#18221C]">Known limitations</h3>
                <p className="mt-1">District weather uses reference-point extraction. The model does not represent irrigation, cultivar, sowing date, pests or management practices.</p>
              </section>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
