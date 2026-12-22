import React, { useState } from 'react';
import { CheckCircle2, Database, FileSpreadsheet, RotateCcw, Server, X } from 'lucide-react';
import { DataSourceMode, ResearchDatasetBundle } from '../../types/agriculture';
import { buildResearchBundle, parseColabCSV } from '../../utils/statistics';
import { checkBackendHealth, fetchResearchBundleFromBackend } from '../../services/api';
import { getDemoResearchBundle } from '../../data/demoResearchData';

interface DataSourceModalProps {
  open: boolean;
  onClose: () => void;
  currentMode: DataSourceMode;
  backendUrl: string;
  onChangeBackendUrl: (url: string) => void;
  onApplyBundle: (bundle: ResearchDatasetBundle) => void;
}

export const DataSourceModal: React.FC<DataSourceModalProps> = ({
  open,
  onClose,
  currentMode,
  backendUrl,
  onChangeBackendUrl,
  onApplyBundle,
}) => {
  const [urlInput, setUrlInput] = useState(backendUrl || 'http://localhost:8000');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const handleConnectBackend = async () => {
    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const health = await checkBackendHealth(urlInput);
      if (!health.reachable) {
        setErrorMsg(health.message);
        setLoading(false);
        return;
      }
      const bundle = await fetchResearchBundleFromBackend(urlInput);
      onChangeBackendUrl(urlInput);
      onApplyBundle(bundle);
      setStatusMsg('Connected to FastAPI backend and loaded notebook dataset.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to fetch data from backend.');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const text = await file.text();
      const { records, errors } = parseColabCSV(text);
      if (records.length === 0) {
        setErrorMsg(errors[0] || 'No valid rows parsed from CSV.');
        setLoading(false);
        return;
      }
      const bundle = buildResearchBundle(records, 'uploaded', `Uploaded: ${file.name}`);
      onApplyBundle(bundle);
      setStatusMsg(
        `Loaded ${records.length} observations across ${bundle.districts.length} districts from ${file.name}.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to read CSV file.');
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  const handleResetDemo = () => {
    setErrorMsg(null);
    onApplyBundle(getDemoResearchBundle());
    setStatusMsg('Switched to clearly labelled Demo Mode (Sample Punjab Kharif Dataset).');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#18221C]/45">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="data-source-title"
        className="w-full max-w-2xl rounded-xl bg-white border border-[#DFE4DC] shadow-xl overflow-hidden max-h-[90vh] flex flex-col"
      >
        <div className="px-5 py-4 border-b border-[#DFE4DC] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Database className="w-4 h-4 text-[#14452F]" />
            <h2 id="data-source-title" className="text-base font-semibold text-[#18221C]">
              Data Source &amp; Colab Pipeline Connection
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#4F5D54] hover:bg-[#EEF1EC]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 text-xs text-[#304237]">
          <p className="leading-relaxed text-[#4F5D54]">
            Current active mode:{' '}
            <strong className="text-[#18221C]">
              {currentMode === 'backend'
                ? 'Production FastAPI Backend'
                : currentMode === 'uploaded'
                ? 'Uploaded Colab CSV Preview'
                : 'Demo Mode (Sample Punjab Kharif Data)'}
            </strong>
            . Choose how to supply your Google Colab notebook data and trained scikit-learn models.
          </p>

          {statusMsg && (
            <div className="rounded-lg bg-[#E8F3EC] border border-[#B9DBC5] px-3.5 py-2.5 text-[#14452F] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-red-800">
              {errorMsg}
            </div>
          )}

          {/* Option 1: FastAPI Production Backend */}
          <div className="rounded-xl border border-[#DFE4DC] p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#18221C]">
              <Server className="w-4 h-4 text-[#14452F]" />
              <span>1. Connect Production FastAPI Backend</span>
            </div>
            <p className="text-[#4F5D54] leading-relaxed">
              Run <code className="font-mono bg-[#EEF1EC] px-1 py-0.5 rounded">uvicorn main:app --port 8000</code> inside{' '}
              <code className="font-mono bg-[#EEF1EC] px-1 py-0.5 rounded">backend/</code> with your exported{' '}
              <code className="font-mono bg-[#EEF1EC] px-1 py-0.5 rounded">.joblib</code> pipelines and CSVs.
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="http://localhost:8000"
                className="flex-1 h-9 rounded-lg border border-[#CFD8CB] px-3 font-mono text-xs text-[#18221C] focus:outline-none focus:ring-2 focus:ring-[#14452F]"
              />
              <button
                type="button"
                disabled={loading}
                onClick={handleConnectBackend}
                className="h-9 px-4 rounded-lg bg-[#14452F] text-white font-medium hover:bg-[#0F3524] disabled:opacity-50 whitespace-nowrap"
              >
                {loading ? 'Connecting...' : 'Connect Backend'}
              </button>
            </div>
          </div>

          {/* Option 2: Direct Colab CSV Import */}
          <div className="rounded-xl border border-[#DFE4DC] p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#18221C]">
              <FileSpreadsheet className="w-4 h-4 text-[#14452F]" />
              <span>2. Import Exported Colab Dataset CSV</span>
            </div>
            <p className="text-[#4F5D54] leading-relaxed">
              Upload your CSV containing the exact 12 columns:{' '}
              <span className="font-mono text-[11px] text-[#18221C]">
                District, Year, Lat, Lon, Temperature_Mean, Temperature_Max, Temperature_Min, Humidity_Mean,
                Wind_Speed_Mean, Pressure_Mean, Solar_Radiation_Mean, Rainfall_Total
              </span>{' '}
              plus <span className="font-mono text-[11px] text-[#18221C]">Yield_Ton_Ha</span> and optional{' '}
              <span className="font-mono text-[11px] text-[#18221C]">
                Pred_Ridge_Regression, Pred_Random_Forest, Pred_Gradient_Boosting
              </span>.
            </p>
            <label className="inline-flex items-center gap-2 h-9 px-4 rounded-lg border border-[#CFD8CB] bg-[#FAFBF9] hover:bg-[#EEF1EC] text-[#14452F] font-medium cursor-pointer transition-colors">
              <FileSpreadsheet className="w-4 h-4" />
              <span>Select Colab CSV File</span>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
          </div>

          {/* Option 3: Reset to Demo Mode */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4F5D54] hover:text-[#18221C]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Switch to Demo Mode</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-lg bg-[#EEF1EC] text-[#18221C] font-medium hover:bg-[#DFE4DC]"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
