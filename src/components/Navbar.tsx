import React from 'react';
import {
  CalendarDays,
  Users,
  Archive,
  Trophy,
  Layers,
  RotateCcw,
  Zap,
  LogOut,
  Flame,
  Timer,
  ListChecks,
} from 'lucide-react';
import { TabView, UserProfile } from '../types';

interface NavbarProps {
  activeTab: TabView;
  setActiveTab: (tab: TabView) => void;
  userProfile: UserProfile;
  backlogCount?: number;
  isFocusRunning?: boolean;
  isFocusOvertime?: boolean;
  focusDisplayTime?: string;
  isPartnerFocusing?: boolean;
  onOpenLoginModal: () => void;
  onOpenFirebaseModal?: () => void;
  onSwitchProfile: () => void;
  onResetNewWeek: () => void;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  userProfile,
  backlogCount = 0,
  isFocusRunning = false,
  isFocusOvertime = false,
  focusDisplayTime,
  isPartnerFocusing = false,
  onOpenFirebaseModal,
  onResetNewWeek,
  onLogout,
}) => {
  const tabs = [
    {
      id: 'MY_WEEK' as TabView,
      labelAr: 'أسبوعي',
      labelEn: 'My Week',
      icon: CalendarDays,
    },
    {
      id: 'PARTNER_WEEK' as TabView,
      labelAr: 'الشريك',
      labelEn: 'Partner',
      icon: Users,
    },
    {
      id: 'FOCUS' as TabView,
      labelAr: 'تركيز',
      labelEn: 'Focus',
      icon: Timer,
    },
    {
      id: 'PLANNER' as TabView,
      labelAr: 'الجدول',
      labelEn: 'Plan',
      icon: ListChecks,
    },
    {
      id: 'BACKLOG' as TabView,
      labelAr: 'متراكم',
      labelEn: 'Backlog',
      icon: Layers,
      count: backlogCount,
    },
    {
      id: 'HALL_OF_FAME' as TabView,
      labelAr: 'الأبطال',
      labelEn: 'Champions',
      icon: Trophy,
    },
    {
      id: 'HISTORY' as TabView,
      labelAr: 'السجل',
      labelEn: 'History',
      icon: Archive,
    },
  ];

  const initials = userProfile.name
    .split(' ')
    .map((n) => n[0])
    .join('');

  return (
    <>
      {/* Top Command Bar */}
      <header className="sticky top-0 z-40 w-full surface-nav border-b px-3 sm:px-6 h-15 flex items-center">
        <div className="max-w-7xl w-full mx-auto flex items-center justify-between gap-4">
          {/* Zone 1: Crisp Brand Lockup */}
          <button
            type="button"
            onClick={() => setActiveTab('MY_WEEK')}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-400 via-teal-500 to-emerald-600 flex items-center justify-center shadow-sm shadow-emerald-500/20">
              <Zap className="w-4 h-4 text-slate-950 fill-slate-950" />
            </div>
            <span className="text-base sm:text-lg font-extrabold tracking-tight text-white font-['Outfit'] whitespace-nowrap">
              Duo<span className="text-emerald-400">Tracker</span>
            </span>
          </button>

          {/* Zone 2: Clean Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1 bg-slate-950/70 p-1 rounded-xl border border-slate-800/80">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              const isFocusTab = tab.id === 'FOCUS';

              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-slate-800/95 text-white shadow-sm ring-1 ring-white/10'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900/60'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isFocusTab && isFocusOvertime
                        ? 'text-amber-400'
                        : isActive
                          ? 'text-emerald-400'
                          : 'text-slate-500'
                    }`}
                  />
                  <span>{tab.labelEn}</span>

                  {isFocusTab && isFocusRunning && focusDisplayTime && activeTab !== 'FOCUS' && (
                    <span
                      dir="ltr"
                      className={`text-[10px] font-mono font-bold tabular-nums px-1.5 py-0.5 rounded-md ${
                        isFocusOvertime
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {focusDisplayTime}
                    </span>
                  )}

                  {isFocusTab && !isFocusRunning && isPartnerFocusing && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse"
                      title="Partner is focusing live"
                    />
                  )}

                  {tab.count !== undefined && tab.count > 0 && (
                    <span className="text-[10px] font-mono font-extrabold text-amber-400 tabular-nums">
                      ({tab.count})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Streamlined Utility & Account Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {onOpenFirebaseModal && (
              <button
                type="button"
                onClick={onOpenFirebaseModal}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-900/90 hover:bg-slate-800 text-amber-400 border border-slate-800 hover:border-amber-500/40 transition-colors flex items-center justify-center cursor-pointer shrink-0"
                title="Firebase Cloud Sync Status"
                aria-label="Firebase Cloud Sync Status"
              >
                <Flame className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onResetNewWeek}
              className="h-9 px-3 rounded-lg bg-slate-900/90 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 transition-colors hidden md:flex items-center gap-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
              title="Archive current week and start a new week"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>New Week</span>
            </button>

            <div
              className="h-8 sm:h-9 px-2 sm:px-2.5 rounded-lg bg-slate-900/90 border border-slate-800 flex items-center gap-2 select-none max-w-[138px] sm:max-w-none"
              title={`Logged in as ${userProfile.name}`}
            >
              <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-md bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-extrabold text-[10px] shrink-0">
                {initials}
              </div>
              <div className="text-left min-w-0 leading-none">
                <div className="text-white text-[11px] sm:text-xs font-bold truncate">
                  {userProfile.name.split(' ')[0]}
                </div>
                <div className="text-[9.5px] text-slate-400 mt-0.5 truncate">
                  {userProfile.track === 'SCI_MATH' ? 'Sci Math' : 'Sci Bio'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-900/90 hover:bg-rose-500/15 text-slate-400 hover:text-rose-300 border border-slate-800 hover:border-rose-500/35 transition-colors flex items-center justify-center shrink-0 cursor-pointer"
              title="Log out"
              aria-label="Log out"
            >
              <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Compact Mobile Bottom Dock */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-50 surface-nav border-t px-1.5 py-1 pb-[max(0.25rem,env(safe-area-inset-bottom))]">
        <div className="grid grid-cols-7 gap-0.5 max-w-xl mx-auto">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const isFocusTab = tab.id === 'FOCUS';

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex flex-col items-center justify-center py-1.5 px-0.5 rounded-lg transition-colors duration-150 cursor-pointer ${
                  isActive
                    ? 'bg-emerald-500/12 text-emerald-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 w-5 h-0.5 rounded-full bg-emerald-400" />
                )}

                {tab.count !== undefined && tab.count > 0 && (
                  <span className="absolute top-0.5 right-1 min-w-[15px] h-[15px] px-0.5 text-[9px] font-black rounded-full bg-amber-400 text-slate-950 flex items-center justify-center tabular-nums">
                    {tab.count}
                  </span>
                )}

                {isFocusTab && (isFocusRunning || isPartnerFocusing) && (
                  <span
                    className={`absolute top-1 right-1.5 w-1.5 h-1.5 rounded-full animate-pulse ${
                      isFocusOvertime
                        ? 'bg-amber-400'
                        : isFocusRunning
                          ? 'bg-emerald-400'
                          : 'bg-violet-400'
                    }`}
                  />
                )}

                <Icon
                  className={`w-4 h-4 mb-0.5 ${
                    isFocusTab && isFocusOvertime
                      ? 'text-amber-400'
                      : isActive
                        ? 'text-emerald-400'
                        : 'text-slate-500'
                  }`}
                />
                <span className="text-[9.5px] font-semibold leading-tight truncate w-full text-center">
                  {tab.labelAr}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
