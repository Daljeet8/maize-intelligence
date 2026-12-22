import React, { useState } from 'react';
import { Database, Sprout } from 'lucide-react';
import { MODEL_FEATURES } from '../data/punjabDistricts';
import { ResearchDatasetBundle } from '../types/agriculture';
import { SectionCard } from '../components/ui/CommonUI';

interface AboutProjectViewProps {
  bundle: ResearchDatasetBundle;
  onOpenDataSource: () => void;
}

export const AboutProjectView: React.FC<AboutProjectViewProps> = ({
  bundle,
  onOpenDataSource,
}) => {
  const [bannerFailed, setBannerFailed] = useState(false);

  const workflowStages = [
    {
      step: '01. NASA POWER Weather Collection',
      detail:
        'Daily meteorological parameters collected using district headquarters/reference coordinates across Punjab.',
    },
    {
      step: '02. Kharif Growing Season Filtering',
      detail:
        'Weather records filtered strictly to the Punjab Kharif maize growing window (June–October) and aggregated by district and year.',
    },
    {
      step: '03. Yield Integration & Preprocessing',
      detail:
        'Merged with historical district-wise maize yield (Yield_Ton_Ha) using consistent feature selection and scikit-learn preprocessing.',
    },
    {
      step: '04. Leave-One-Year-Out (LOYO) Validation',
      detail:
        'Each harvest year is held out sequentially as an unseen test fold to evaluate temporal generalization across Ridge Regression, Random Forest, and Gradient Boosting.',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Banner with Kharif Maize Field Photography */}
      <div className="relative rounded-xl overflow-hidden border border-[#DFE4DC] bg-[#14452F] min-h-[210px] flex items-end">
        {!bannerFailed ? (
          <img
            src="/src/assets/images/punjab_kharif_maize_1797178951154.jpg"
            alt="Kharif maize agricultural fields in Punjab, India"
            referrerPolicy="no-referrer"
            onError={() => setBannerFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#14452F] to-[#2E7D4F] flex items-center justify-center opacity-40">
            <Sprout className="w-16 h-16 text-white" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F3524]/95 via-[#0F3524]/60 to-transparent" />
        <div className="relative z-10 p-6 text-white max-w-3xl">
          <p className="text-xs text-white/80 font-medium">
            Academic Research Project · Punjab, India
          </p>
          <h2 className="text-xl sm:text-2xl font-semibold mt-1">
            District-Wise Maize Yield Prediction in Punjab, India Using Environmental and Machine Learning Parameters
          </h2>
          <p className="text-xs sm:text-sm text-white/85 mt-2 leading-relaxed">
            Built to mirror the exact Google Colab data engineering, NASA POWER meteorological aggregation, Leave-One-Year-Out validation, and trained scikit-learn prediction workflow.
          </p>
        </div>
      </div>

      {/* Methodology Workflow */}
      <SectionCard
        title="Research Methodology & ML Pipeline"
        subtitle="Preserving the notebook's feature structure, preprocessing steps, and validation protocol."
        action={
          <button
            type="button"
            onClick={onOpenDataSource}
            className="h-9 px-3.5 rounded-lg bg-[#14452F] hover:bg-[#0F3524] text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Database className="w-3.5 h-3.5" />
            <span>Connect Colab Backend</span>
          </button>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {workflowStages.map((stage) => (
            <div
              key={stage.step}
              className="rounded-lg border border-[#E5EAE2] bg-[#FAFBF9] p-4"
            >
              <h4 className="text-sm font-semibold text-[#18221C]">{stage.step}</h4>
              <p className="text-xs text-[#4F5D54] mt-1.5 leading-relaxed">{stage.detail}</p>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* Feature Schema Reference */}
      <SectionCard
        title="Exact Model Input Schema (12 Features)"
        subtitle={`Target variable: Yield_Ton_Ha (t/ha) · Current active dataset: ${bundle.datasetName}`}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#E5EAE2] text-[#707E75]">
                <th className="py-2 text-left font-medium">Model Feature</th>
                <th className="py-2 text-left font-medium">Display Label</th>
                <th className="py-2 text-left font-medium">Unit</th>
                <th className="py-2 text-left font-medium">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1EC]">
              {MODEL_FEATURES.map((f) => (
                <tr key={f.key} className="hover:bg-[#FAFBF9]">
                  <td className="py-2 font-mono text-[#14452F] font-medium">{f.key}</td>
                  <td className="py-2 font-medium text-[#18221C]">{f.label}</td>
                  <td className="py-2 font-mono text-[#707E75]">{f.unit || '—'}</td>
                  <td className="py-2 text-[#4F5D54]">{f.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
};
