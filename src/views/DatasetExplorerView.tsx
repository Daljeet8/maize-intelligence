import React, { useMemo, useState } from 'react';
import { ArrowDownUp, Download, Search } from 'lucide-react';
import { ModelName, ResearchDatasetBundle } from '../types/agriculture';
import { exportRecordsToCSV } from '../utils/statistics';
import { EmptyState, SectionCard } from '../components/ui/CommonUI';

interface DatasetExplorerViewProps {
  bundle: ResearchDatasetBundle;
  selectedModel: ModelName;
  onSelectModel: (model: ModelName) => void;
}

type SortKey =
  | 'District'
  | 'Year'
  | 'Yield_Ton_Ha'
  | 'Predicted'
  | 'Temperature_Mean'
  | 'Temperature_Max'
  | 'Temperature_Min'
  | 'Rainfall_Total'
  | 'Humidity_Mean'
  | 'Solar_Radiation_Mean';

export const DatasetExplorerView: React.FC<DatasetExplorerViewProps> = ({
  bundle,
  selectedModel,
  onSelectModel,
}) => {
  const [searchDistrict, setSearchDistrict] = useState('');
  const [yearFilter, setYearFilter] = useState<string>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('Year');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const filtered = useMemo(() => {
    const q = searchDistrict.trim().toLowerCase();
    return bundle.records.filter((r) => {
      const matchDist = q === '' || r.District.toLowerCase().includes(q);
      const matchYr = yearFilter === 'ALL' || r.Year === Number(yearFilter);
      return matchDist && matchYr;
    });
  }, [bundle.records, searchDistrict, yearFilter]);

  const sorted = useMemo(() => {
    const copy = [...filtered];
    copy.sort((a, b) => {
      let va: number | string;
      let vb: number | string;

      if (sortKey === 'District') {
        va = a.District;
        vb = b.District;
      } else if (sortKey === 'Predicted') {
        va = a.predictions?.[selectedModel] ?? -Infinity;
        vb = b.predictions?.[selectedModel] ?? -Infinity;
      } else if (sortKey === 'Yield_Ton_Ha') {
        va = a.Yield_Ton_Ha ?? -Infinity;
        vb = b.Yield_Ton_Ha ?? -Infinity;
      } else {
        va = a[sortKey];
        vb = b[sortKey];
      }

      if (typeof va === 'string' && typeof vb === 'string') {
        return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      return sortAsc ? Number(va) - Number(vb) : Number(vb) - Number(va);
    });
    return copy;
  }, [filtered, sortKey, sortAsc, selectedModel]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginated = sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((v) => !v);
    } else {
      setSortKey(key);
      setSortAsc(key === 'District');
    }
    setPage(1);
  };

  const handleDownloadCSV = () => {
    const csv = exportRecordsToCSV(sorted, selectedModel);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `punjab_maize_filtered_${selectedModel.toLowerCase().replace(/\s+/g, '_')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const SortHeader: React.FC<{ col: SortKey; label: string; align?: 'left' | 'right' }> = ({
    col,
    label,
    align = 'right',
  }) => (
    <th className={`py-2.5 px-3 font-medium whitespace-nowrap ${align === 'left' ? 'text-left' : 'text-right'}`}>
      <button
        type="button"
        onClick={() => handleSort(col)}
        className={`inline-flex items-center gap-1 hover:text-[#14452F] transition-colors ${
          sortKey === col ? 'text-[#14452F] font-semibold' : 'text-[#4F5D54]'
        }`}
      >
        <span>{label}</span>
        <ArrowDownUp className="w-3 h-3 opacity-65" />
      </button>
    </th>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold text-[#18221C]">
            Dataset Explorer
          </h2>
          <p className="text-sm text-[#4F5D54] mt-1">
            Inspect historical district-year records alongside out-of-fold ML predictions. Clearly separates observed <code className="font-mono text-xs text-[#18221C]">Yield_Ton_Ha</code> from model outputs.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadCSV}
          disabled={sorted.length === 0}
          className="h-10 px-4 rounded-lg bg-[#14452F] hover:bg-[#0F3524] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 self-start md:self-auto"
        >
          <Download className="w-4 h-4" />
          <span>Download Filtered CSV ({sorted.length})</span>
        </button>
      </div>

      <SectionCard
        title="Historical Observations & Model Predictions"
        subtitle="Filter by district name or harvest year, click any column heading to sort, or export the active view."
      >
        {/* Filter controls */}
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-[#707E75] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchDistrict}
              onChange={(e) => {
                setSearchDistrict(e.target.value);
                setPage(1);
              }}
              placeholder="Search by district…"
              aria-label="Search by district"
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#CFD8CB] bg-[#FAFBF9] text-xs text-[#18221C] focus:outline-none focus:ring-2 focus:ring-[#14452F]"
            />
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="exp-year" className="text-xs font-medium text-[#4F5D54]">
              Year
            </label>
            <select
              id="exp-year"
              value={yearFilter}
              onChange={(e) => {
                setYearFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-lg border border-[#CFD8CB] bg-[#FAFBF9] px-2.5 text-xs text-[#18221C]"
            >
              <option value="ALL">All Years</option>
              {bundle.years.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="exp-model" className="text-xs font-medium text-[#4F5D54]">
              Prediction Model
            </label>
            <select
              id="exp-model"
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
        </div>

        {paginated.length === 0 ? (
          <EmptyState
            title="No matching records"
            description="No district-year observations match your current search or year filter."
            actionLabel="Clear Filters"
            onAction={() => {
              setSearchDistrict('');
              setYearFilter('ALL');
              setPage(1);
            }}
          />
        ) : (
          <>
            <div className="overflow-x-auto custom-scroll border border-[#E5EAE2] rounded-lg">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-[#FAFBF9] border-b border-[#E5EAE2]">
                  <tr>
                    <th colSpan={2} className="py-1.5 px-3 text-left text-[10px] font-semibold text-[#707E75] border-r border-[#E5EAE2]">
                      Location &amp; Season
                    </th>
                    <th colSpan={1} className="py-1.5 px-3 text-right text-[10px] font-semibold text-[#18221C] border-r border-[#E5EAE2]">
                      Historical Observation
                    </th>
                    <th colSpan={2} className="py-1.5 px-3 text-right text-[10px] font-semibold text-[#14452F] border-r border-[#E5EAE2] bg-[#E8F3EC]/50">
                      Model Prediction ({selectedModel})
                    </th>
                    <th colSpan={8} className="py-1.5 px-3 text-left text-[10px] font-semibold text-[#707E75]">
                      NASA POWER Kharif Meteorological Features
                    </th>
                  </tr>
                  <tr className="border-t border-[#E5EAE2]">
                    <SortHeader col="District" label="District" align="left" />
                    <SortHeader col="Year" label="Year" />
                    <SortHeader col="Yield_Ton_Ha" label="Actual Yield (t/ha)" />
                    <SortHeader col="Predicted" label="Predicted (t/ha)" />
                    <th className="py-2.5 px-3 text-right font-medium text-[#4F5D54] whitespace-nowrap border-r border-[#E5EAE2]">
                      Model Used
                    </th>
                    <SortHeader col="Temperature_Mean" label="Temp Mean (°C)" />
                    <SortHeader col="Temperature_Max" label="Temp Max (°C)" />
                    <SortHeader col="Temperature_Min" label="Temp Min (°C)" />
                    <SortHeader col="Humidity_Mean" label="Humidity (%)" />
                    <th className="py-2.5 px-3 text-right font-medium text-[#4F5D54] whitespace-nowrap">
                      Wind (m/s)
                    </th>
                    <th className="py-2.5 px-3 text-right font-medium text-[#4F5D54] whitespace-nowrap">
                      Pressure (kPa)
                    </th>
                    <SortHeader col="Solar_Radiation_Mean" label="Solar (MJ/m²/d)" />
                    <SortHeader col="Rainfall_Total" label="Rainfall (mm)" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1EC]">
                  {paginated.map((row, idx) => {
                    const pred = row.predictions?.[selectedModel];
                    return (
                      <tr key={`${row.District}-${row.Year}-${idx}`} className="hover:bg-[#FAFBF9]">
                        <td className="py-2.5 px-3 font-medium text-[#18221C] whitespace-nowrap">
                          {row.District}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#304237] border-r border-[#EEF1EC]">
                          {row.Year}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#18221C] border-r border-[#EEF1EC]">
                          {row.Yield_Ton_Ha !== null ? row.Yield_Ton_Ha.toFixed(3) : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#14452F] bg-[#E8F3EC]/25">
                          {pred !== undefined ? pred.toFixed(3) : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right text-[#4F5D54] whitespace-nowrap border-r border-[#EEF1EC] bg-[#E8F3EC]/25">
                          {pred !== undefined ? selectedModel : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#304237]">
                          {row.Temperature_Mean.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#304237]">
                          {row.Temperature_Max.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#304237]">
                          {row.Temperature_Min.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#304237]">
                          {row.Humidity_Mean.toFixed(1)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#304237]">
                          {row.Wind_Speed_Mean.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#304237]">
                          {row.Pressure_Mean.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#304237]">
                          {row.Solar_Radiation_Mean.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#304237]">
                          {row.Rainfall_Total.toFixed(1)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#4F5D54]">
              <span className="font-mono tabular-nums">
                Showing {(currentPage - 1) * pageSize + 1}–
                {Math.min(currentPage * pageSize, sorted.length)} of {sorted.length} records
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-8 px-3 rounded-lg border border-[#CFD8CB] bg-white hover:bg-[#EEF1EC] disabled:opacity-45 font-medium text-[#18221C]"
                >
                  Previous
                </button>
                <span className="font-mono tabular-nums px-1">
                  Page {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-8 px-3 rounded-lg border border-[#CFD8CB] bg-white hover:bg-[#EEF1EC] disabled:opacity-45 font-medium text-[#18221C]"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </SectionCard>
    </div>
  );
};
