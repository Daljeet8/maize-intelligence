import React, { useState } from 'react';
import { AlertCircle, Database, HelpCircle, Info } from 'lucide-react';
import { DataSourceMode } from '../../types/agriculture';

interface InfoTooltipProps {
  text: string;
  label?: string;
}

export const InfoTooltip: React.FC<InfoTooltipProps> = ({ text, label = 'More information' }) => {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative inline-flex items-center align-middle ml-1.5">
      <button
        type="button"
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="text-[#707E75] hover:text-[#14452F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14452F] rounded p-0.5 transition-colors"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute z-40 bottom-full left-1/2 -translate-x-1/2 mb-2 w-60 rounded-lg bg-[#18221C] text-white text-xs leading-relaxed p-2.5 shadow-lg pointer-events-none font-normal normal-case"
        >
          {text}
        </span>
      )}
    </span>
  );
};

interface KPICardProps {
  title: string;
  value: string | number;
  unit?: string;
  subtitle?: string;
  tooltip?: string;
  accent?: boolean;
}

export const KPICard: React.FC<KPICardProps> = ({
  title,
  value,
  unit,
  subtitle,
  tooltip,
  accent = false,
}) => {
  return (
    <div
      className={`rounded-xl border p-4 transition-colors ${
        accent
          ? 'bg-[#14452F] text-white border-[#14452F]'
          : 'bg-white text-[#18221C] border-[#DFE4DC]'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <p
          className={`text-xs font-medium tracking-normal ${
            accent ? 'text-white/80' : 'text-[#4F5D54]'
          }`}
        >
          {title}
          {tooltip && !accent && <InfoTooltip text={tooltip} label={title} />}
        </p>
      </div>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span className="text-2xl font-semibold tracking-tight font-mono tabular-nums">
          {value}
        </span>
        {unit && (
          <span
            className={`text-xs font-medium ${
              accent ? 'text-white/80' : 'text-[#707E75]'
            }`}
          >
            {unit}
          </span>
        )}
      </div>
      {subtitle && (
        <p
          className={`mt-1.5 text-xs truncate ${
            accent ? 'text-white/75' : 'text-[#707E75]'
          }`}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
};

interface SectionCardProps {
  title: string;
  subtitle?: string;
  tooltip?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export const SectionCard: React.FC<SectionCardProps> = ({
  title,
  subtitle,
  tooltip,
  action,
  children,
  className = '',
}) => {
  return (
    <section
      className={`rounded-xl bg-white border border-[#DFE4DC] p-5 ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-[#18221C] flex items-center">
            <span className="truncate">{title}</span>
            {tooltip && <InfoTooltip text={tooltip} label={title} />}
          </h3>
          {subtitle && (
            <p className="text-xs text-[#4F5D54] mt-0.5 leading-relaxed">{subtitle}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </section>
  );
};

interface ModeNoticeBannerProps {
  mode: DataSourceMode;
  datasetName: string;
  onOpenDataSource: () => void;
}

export const ModeNoticeBanner: React.FC<ModeNoticeBannerProps> = ({
  mode,
  datasetName,
  onOpenDataSource,
}) => {
  if (mode === 'backend') {
    return (
      <div className="mb-5 rounded-xl bg-[#E8F3EC] border border-[#B9DBC5] px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2.5 text-xs text-[#14452F]">
          <Database className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" />
          <span>
            <strong className="font-semibold">Production Backend Connected</strong>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>{datasetName}</span>
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenDataSource}
          className="text-xs font-medium text-[#14452F] hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          Manage Connection
        </button>
      </div>
    );
  }

  return (
    <div className="mb-5 rounded-xl bg-[#F2F4EE] border border-[#D4DDD0] px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div className="flex items-start sm:items-center gap-2.5 text-xs text-[#304237]">
        <Info className="w-4 h-4 shrink-0 text-[#14452F] mt-0.5 sm:mt-0" />
        <span>
          <strong className="font-semibold text-[#18221C]">
            {mode === 'uploaded' ? 'Colab CSV Preview Mode' : 'Demo Mode (Sample Punjab Kharif Data)'}
          </strong>
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span>
            {mode === 'uploaded'
              ? `${datasetName}. Connect FastAPI backend to run live inference with your serialized .joblib models.`
              : 'Showing representative 2012–2022 Punjab Kharif observations and simulated LOYO metrics because no Colab backend or CSV export is connected yet.'}
          </span>
        </span>
      </div>
      <button
        type="button"
        onClick={onOpenDataSource}
        className="px-3 py-1.5 rounded-lg bg-white border border-[#CFD8CB] text-xs font-medium text-[#14452F] hover:bg-[#E8F3EC] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
      >
        Connect Backend / Import CSV
      </button>
    </div>
  );
};

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionLabel,
  onAction,
}) => (
  <div className="rounded-xl border border-dashed border-[#CBD4C7] bg-[#FAFBF9] p-8 text-center">
    <AlertCircle className="w-6 h-6 text-[#707E75] mx-auto mb-2.5" />
    <h4 className="text-sm font-semibold text-[#18221C]">{title}</h4>
    <p className="text-xs text-[#4F5D54] mt-1 max-w-md mx-auto leading-relaxed">{description}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-4 px-4 py-2 rounded-lg bg-[#14452F] text-white text-xs font-medium hover:bg-[#0F3524] transition-colors"
      >
        {actionLabel}
      </button>
    )}
  </div>
);
