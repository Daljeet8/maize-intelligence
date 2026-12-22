import React, { useState } from 'react';
import { Database, Info, Menu, Sprout } from 'lucide-react';
import { DataSourceMode, DistrictCoord } from '../../types/agriculture';

interface NavbarProps {
  onOpenMobileMenu: () => void;
  districts: DistrictCoord[];
  selectedDistrict: string;
  onSelectDistrict: (district: string) => void;
  onOpenDataSource: () => void;
  onGoToAbout: () => void;
  mode: DataSourceMode;
}

export const Navbar: React.FC<NavbarProps> = ({
  onOpenMobileMenu,
  districts,
  selectedDistrict,
  onSelectDistrict,
  onOpenDataSource,
  onGoToAbout,
  mode,
}) => {
  const [avatarFailed, setAvatarFailed] = useState(false);

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-[#DFE4DC] px-4 lg:px-6 flex items-center justify-between gap-4">
      {/* Left: Mobile trigger + Brand & Regional Context */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-1 rounded-lg text-[#304237] hover:bg-[#EEF1EC] min-w-[40px] min-h-[40px] flex items-center justify-center"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 min-w-0">
          <span className="lg:hidden w-7 h-7 rounded-md bg-[#14452F] text-white flex items-center justify-center shrink-0">
            <Sprout className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-semibold text-[#18221C] truncate">
              Punjab Maize Intelligence
            </h1>
            <p className="hidden md:flex items-center gap-1.5 text-xs text-[#707E75] truncate">
              <span>Punjab, India</span>
              <span aria-hidden="true">·</span>
              <span>District: {selectedDistrict}</span>
              <span aria-hidden="true">·</span>
              <span>
                {mode === 'backend'
                  ? 'Live Backend'
                  : mode === 'uploaded'
                  ? 'Uploaded CSV'
                  : 'Demo Mode'}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Right: District quick selector, data source, project info, researcher profile */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <div className="hidden sm:flex items-center gap-2">
          <label htmlFor="topbar-district" className="text-xs text-[#4F5D54] whitespace-nowrap">
            District
          </label>
          <select
            id="topbar-district"
            value={selectedDistrict}
            onChange={(e) => onSelectDistrict(e.target.value)}
            className="h-9 rounded-lg border border-[#CFD8CB] bg-[#FAFBF9] px-2.5 text-xs font-medium text-[#18221C] focus:outline-none focus:ring-2 focus:ring-[#14452F]"
          >
            {districts.map((d) => (
              <option key={d.District} value={d.District}>
                {d.District}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onOpenDataSource}
          className="h-9 px-3 rounded-lg border border-[#CFD8CB] bg-white hover:bg-[#EEF1EC] text-xs font-medium text-[#14452F] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          title="Configure FastAPI Backend or Import Colab CSV"
        >
          <Database className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Data Source</span>
        </button>

        <button
          type="button"
          onClick={onGoToAbout}
          aria-label="Project information and methodology"
          title="About Project & Methodology"
          className="w-9 h-9 rounded-lg border border-[#CFD8CB] bg-white hover:bg-[#EEF1EC] text-[#4F5D54] hover:text-[#18221C] flex items-center justify-center shrink-0 transition-colors"
        >
          <Info className="w-4 h-4" />
        </button>

        <div
          className="hidden sm:flex items-center gap-2 pl-2 border-l border-[#DFE4DC]"
          title="Academic Research Workspace"
        >
          {!avatarFailed ? (
            <img
              src="/src/assets/images/avatar_researcher_1797178950081.jpg"
              alt="Researcher profile"
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="w-8 h-8 rounded-full object-cover border border-[#CFD8CB]"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-[#14452F] text-white text-xs font-semibold flex items-center justify-center">
              PR
            </div>
          )}
          <div className="hidden xl:block text-left leading-tight">
            <p className="text-xs font-medium text-[#18221C] whitespace-nowrap">Research Workspace</p>
            <p className="text-[11px] text-[#707E75] whitespace-nowrap">Agri-ML Project</p>
          </div>
        </div>
      </div>
    </header>
  );
};
