import React from 'react';
import { AlertCircle, CalendarClock, CloudLightning, ShieldAlert, ThermometerSun } from 'lucide-react';
import { SectionCard } from '../components/ui/CommonUI';

export const WeatherRiskView: React.FC = () => {
  const plannedIndicators = [
    {
      icon: ThermometerSun,
      title: 'Kharif Heat-Stress Exposure',
      description:
        'Planned tracking of cumulative days where daily maximum temperature exceeds tassel/silking thermal thresholds during July–September.',
    },
    {
      icon: CloudLightning,
      title: 'Monsoon Deficit & Waterlogging Index',
      description:
        'Planned seasonal rainfall anomaly and consecutive dry-spell or extreme-precipitation indicators derived from NASA POWER daily series.',
    },
    {
      icon: ShieldAlert,
      title: 'Supervised Disease-Risk Modelling (Requires Field Labels)',
      description:
        'Future supervised risk classification will only be enabled once ground-truth, district-level crop disease incidence datasets are collected and validated.',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#707E75]">
          Upcoming Module · Planned Research Extension
        </p>
        <h2 className="text-xl sm:text-2xl font-semibold text-[#18221C] mt-1">
          Weather-Based Crop Risk Assessment (Coming Soon)
        </h2>
        <p className="text-sm text-[#4F5D54] mt-1 max-w-3xl">
          This secondary module is reserved for future agronomic risk and climate-stress decision support built on top of the Punjab Kharif meteorological pipeline.
        </p>
      </div>

      {/* Explicit Scientific Scope Notice */}
      <div className="rounded-xl bg-[#FAFBF9] border border-[#DFE4DC] p-5 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-[#14452F] shrink-0 mt-0.5" />
        <div className="text-xs text-[#304237] leading-relaxed space-y-1.5">
          <p className="font-semibold text-[#18221C] text-sm">
            Current Research Scope &amp; Model Boundaries
          </p>
          <p>
            The active research pipeline predicts district-wise Kharif maize yield (<code className="font-mono text-[#18221C]">Yield_Ton_Ha</code>) from seasonal environmental parameters.{' '}
            <strong className="text-[#18221C]">
              It does not include a trained crop disease or pest prediction model.
            </strong>{' '}
            In accordance with rigorous scientific validation standards, no disease or risk predictions are generated without appropriate disease-labelled training data and out-of-sample validation.
          </p>
        </div>
      </div>

      <SectionCard
        title="Planned Weather-Based Risk Architecture"
        subtitle="Conceptual roadmap for future integration once validated agronomic stress labels become available."
        action={
          <span className="inline-flex items-center gap-1.5 text-xs text-[#707E75]">
            <CalendarClock className="w-4 h-4" />
            <span>Under Future Development</span>
          </span>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {plannedIndicators.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-xl border border-[#E5EAE2] bg-[#FAFBF9] p-4 space-y-2.5"
              >
                <div className="w-9 h-9 rounded-lg bg-[#E8F3EC] text-[#14452F] flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
                <h4 className="text-sm font-semibold text-[#18221C]">{item.title}</h4>
                <p className="text-xs text-[#4F5D54] leading-relaxed">{item.description}</p>
              </div>
            );
          })}
        </div>
      </SectionCard>
    </div>
  );
};
