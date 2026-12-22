import React from 'react';
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  CloudRain,
  Compass,
  MapPin,
  ShieldAlert,
  Sprout,
  Table2,
  X,
} from 'lucide-react';
import { NavSection } from '../../types/agriculture';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  suffix?: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: Compass },
  { id: 'predict', label: 'Yield Prediction', icon: Sprout },
  { id: 'districts', label: 'District Analysis', icon: MapPin },
  { id: 'environment', label: 'Environmental Analysis', icon: CloudRain },
  { id: 'performance', label: 'Model Performance', icon: Award },
  { id: 'diagnostics', label: 'Prediction Diagnostics', icon: Activity },
  { id: 'explorer', label: 'Dataset Explorer', icon: Table2 },
  { id: 'risk', label: 'Weather-Based Risk Assessment', icon: ShieldAlert, suffix: 'Soon' },
  { id: 'about', label: 'About Project', icon: BookOpen },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) => {
  const handleSelect = (id: NavSection) => {
    onSelectSection(id);
    onCloseMobile();
  };

  const navContent = (isMobile: boolean) => (
    <div className="flex flex-col h-full bg-white border-r border-[#DFE4DC]">
      <div className="h-16 px-4 flex items-center justify-between border-b border-[#DFE4DC] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#14452F] text-white flex items-center justify-center shrink-0">
            <BarChart3 className="w-4 h-4" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#18221C] truncate">
                Punjab Maize
              </p>
              <p className="text-[11px] text-[#707E75] truncate">
                Yield Intelligence
              </p>
            </div>
          )}
        </div>

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="p-2 rounded-lg text-[#4F5D54] hover:bg-[#EEF1EC] hover:text-[#18221C]"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-[#707E75] hover:bg-[#EEF1EC] hover:text-[#18221C] text-xs font-mono"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? '»' : '«'}
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Dashboard navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              title={collapsed && !isMobile ? item.label : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left text-[13px] font-medium transition-colors min-h-[42px] ${
                active
                  ? 'bg-[#14452F] text-white'
                  : 'text-[#304237] hover:bg-[#EEF1EC] hover:text-[#18221C]'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-[#4F5D54]'}`} />
              {(!collapsed || isMobile) && (
                <span className="flex-1 truncate">{item.label}</span>
              )}
              {(!collapsed || isMobile) && item.suffix && (
                <span
                  className={`text-[10px] font-normal shrink-0 ${
                    active ? 'text-white/75' : 'text-[#707E75]'
                  }`}
                >
                  {item.suffix}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {(!collapsed || isMobile) && (
        <div className="p-4 border-t border-[#DFE4DC] text-[11px] text-[#707E75] space-y-1 shrink-0">
          <p className="font-medium text-[#4F5D54]">Kharif Season · June–October</p>
          <p>Target: Yield_Ton_Ha (t/ha)</p>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop fixed/collapsible sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[260px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{navContent(false)}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#18221C]/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[272px] max-w-[85vw] h-full">
            {navContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};
