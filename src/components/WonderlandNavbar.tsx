import React from 'react';
import { useApp } from '../context/AppContext';
import { parseLocalDate, formatLocalDate, formatFriendlyDate } from '../utils/dateUtils';
import {
  CalendarDays,
  Package,
  ShoppingCart,
  Moon,
  Sun,
  Sparkles,
  Settings,
  Cloud,
  RefreshCw,
  WifiOff,
  Download,
  Smartphone,
  Tablet
} from 'lucide-react';

interface WonderlandNavbarProps {
  onOpenSettings: () => void;
  hasAvailableUpdate?: boolean;
  onOpenUpdate?: () => void;
}

export const WonderlandNavbar: React.FC<WonderlandNavbarProps> = ({
  onOpenSettings,
  hasAvailableUpdate = false,
  onOpenUpdate,
}) => {
  const {
    activeTab,
    setActiveTab,
    payPeriod,
    dayPlans,
    pantry,
    shoppingList,
    theme,
    toggleTheme,
    syncStatus,
    googleConnected,
    manualCloudSync,
    isPhoneShopperMode,
  } = useApp();

  const totalMealsPlanned = dayPlans.reduce((acc, day) => {
    return acc + Object.values(day.meals).reduce((sum, list) => sum + list.length, 0);
  }, 0);

  const neededShoppingCount = shoppingList.filter((item) => item.toBuyAmount > 0 && !item.isChecked).length;
  const lowPantryCount = pantry.filter((item) => item.quantity <= item.minThreshold).length;

  const startDateFormatted = formatFriendlyDate(payPeriod.startDate, { month: 'short', day: 'numeric' });
  const endDateObj = parseLocalDate(payPeriod.startDate);
  endDateObj.setDate(endDateObj.getDate() + payPeriod.periodDays - 1);
  const endDateFormatted = formatFriendlyDate(formatLocalDate(endDateObj), { month: 'short', day: 'numeric' });

  return (
    <>
      <header className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 text-slate-100 px-3 md:px-4 py-2 shadow-xl shadow-violet-950/20 print:hidden">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 md:gap-3">
          {/* Wonderland Meal Planner Brand Crest & Date Cycle Pill */}
          <div className="flex items-center space-x-2.5 flex-shrink-0">
            <button
              type="button"
              onClick={onOpenSettings}
              className="flex items-center gap-2 group focus:outline-none cursor-pointer"
              title="Wonderland Meal Planner Settings"
            >
              <img
                src="/logo-icon.png"
                alt="Wonderland Meal Planner"
                className="h-9 w-9 md:h-10 md:w-10 rounded-xl object-cover border border-amber-400/40 shadow-md shadow-violet-900/40 transition-transform group-active:scale-95"
              />
              <div className="text-left leading-tight">
                <div className="font-wonderland text-sm md:text-base font-bold bg-gradient-to-r from-amber-300 via-amber-100 to-violet-300 bg-clip-text text-transparent tracking-wide">
                  Wonderland
                </div>
                <div className="text-[10px] text-slate-400 font-medium tracking-wider uppercase flex items-center gap-1">
                  {isPhoneShopperMode ? (
                    <>
                      <Smartphone className="w-2.5 h-2.5 text-violet-400" />
                      <span>Shopper Mode</span>
                    </>
                  ) : (
                    <>
                      <Tablet className="w-2.5 h-2.5 text-amber-400" />
                      <span>Meal Planner</span>
                    </>
                  )}
                </div>
              </div>
            </button>

            <div className="hidden md:block border-l border-slate-800/80 pl-2.5">
              <button
                type="button"
                onClick={onOpenSettings}
                className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-slate-850/90 hover:bg-slate-800 border border-slate-800 hover:border-amber-400/40 text-xs text-slate-300 hover:text-amber-300 transition-all flex items-center gap-1.5 font-medium"
              >
                <CalendarDays className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
                <span className="whitespace-nowrap">
                  {startDateFormatted} – {endDateFormatted} ({payPeriod.periodDays}d)
                </span>
                <Settings className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
              </button>
            </div>
          </div>

          {/* Center Tablet Navigation Tabs (Hidden in Phone Shopper Mode — shown in bottom bar instead) */}
          {!isPhoneShopperMode && (
            <nav className="hidden md:flex items-center bg-slate-850/80 p-1 rounded-2xl border border-slate-800 space-x-1 shadow-inner overflow-x-auto scrollbar-none">
              <button
                type="button"
                onClick={() => setActiveTab('planner')}
                className={`min-h-[44px] flex items-center space-x-2 px-3 md:px-4 py-2 rounded-xl text-xs md:text-sm font-semibold transition-all duration-150 whitespace-nowrap ${
                  activeTab === 'planner'
                    ? 'wl-btn-primary bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-900/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <CalendarDays className="w-4 h-4 flex-shrink-0" />
                <span className="hidden lg:inline">Pay Period Planner</span>
                <span className="lg:hidden">Planner</span>
                {totalMealsPlanned > 0 && (
                  <span className="text-xs px-1.5 py-0.5 rounded-full bg-slate-900/60 text-amber-300 font-mono">
                    {totalMealsPlanned}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('recipes')}
                className={`min-h-[44px] flex items-center space-x-2 px-3 md:px-4 py-2 rounded-xl text-xs md:text-sm font-semibold transition-all duration-150 whitespace-nowrap ${
                  activeTab === 'recipes'
                    ? 'wl-btn-primary bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-900/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Sparkles className="w-4 h-4 text-amber-400 flex-shrink-0" />
                <span className="hidden lg:inline">Recipe Discovery</span>
                <span className="lg:hidden">Recipes</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('pantry')}
                className={`min-h-[44px] flex items-center space-x-2 px-3 md:px-4 py-2 rounded-xl text-xs md:text-sm font-semibold transition-all duration-150 relative whitespace-nowrap ${
                  activeTab === 'pantry'
                    ? 'wl-btn-primary bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-900/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Package className="w-4 h-4 flex-shrink-0" />
                <span className="hidden lg:inline">Wonderland Larder</span>
                <span className="lg:hidden">Larder</span>
                {lowPantryCount > 0 && (
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('shopping')}
                className={`min-h-[44px] flex items-center space-x-2 px-3 md:px-4 py-2 rounded-xl text-xs md:text-sm font-semibold transition-all duration-150 relative whitespace-nowrap ${
                  activeTab === 'shopping'
                    ? 'wl-btn-primary bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-900/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <ShoppingCart className="w-4 h-4 flex-shrink-0" />
                <span className="hidden lg:inline">Shopping List</span>
                <span className="lg:hidden">Shopping</span>
                {neededShoppingCount > 0 && (
                  <span className="text-xs px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-bold font-mono">
                    {neededShoppingCount}
                  </span>
                )}
              </button>
            </nav>
          )}

          {/* Right Tools: Update Pill, Google Drive Sync, Settings & Theme Toggle */}
          <div className="flex items-center space-x-1.5 md:space-x-2 flex-shrink-0">
            {hasAvailableUpdate && onOpenUpdate && (
              <button
                type="button"
                onClick={onOpenUpdate}
                className="min-h-[42px] px-2.5 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-300 hover:bg-amber-500/30 text-xs font-bold flex items-center gap-1.5 animate-pulse"
                title="New Wonderland update ready on GitHub"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Update</span>
              </button>
            )}

            {/* Google Drive Account Sync Pill */}
            <button
              type="button"
              onClick={() => manualCloudSync(true)}
              className={`min-h-[42px] px-2.5 md:px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
                syncStatus === 'synced'
                  ? 'bg-teal-500/15 text-teal-300 border-teal-500/35 hover:bg-teal-500/25'
                  : syncStatus === 'syncing'
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:border-violet-400/50 hover:text-violet-200'
              }`}
              title={
                googleConnected
                  ? 'Connected to Google Drive AppData — Tap to sync now'
                  : 'Tap to connect Google Account Drive Sync'
              }
            >
              {syncStatus === 'synced' ? (
                <>
                  <Cloud className="w-4 h-4 text-teal-400" />
                  <span className="hidden sm:inline">Drive Synced</span>
                </>
              ) : syncStatus === 'syncing' ? (
                <>
                  <RefreshCw className="w-4 h-4 text-amber-300 animate-spin" />
                  <span className="hidden sm:inline">Syncing...</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-4 h-4 text-slate-400" />
                  <span className="hidden sm:inline">{googleConnected ? 'Tap to Sync' : 'Connect Google'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="min-w-[42px] min-h-[42px] p-2 rounded-xl bg-slate-800/90 text-slate-300 hover:text-amber-300 hover:bg-slate-700 transition-colors border border-slate-700/60 flex items-center justify-center"
              title="Wonderland Settings, Google Sync & Updates"
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="min-w-[42px] min-h-[42px] p-2 rounded-xl bg-slate-800/90 text-slate-300 hover:text-white hover:bg-slate-700 transition-colors border border-slate-700/60 flex items-center justify-center"
              title={theme === 'dark' ? 'Switch to Mad Tea Party Light Mode' : 'Switch to Enchanted Midnight Dark Mode'}
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-violet-500" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Phone Shopper Mode: Thumb-Friendly Fixed Bottom Navigation Bar */}
      {isPhoneShopperMode && (
        <nav className="fixed bottom-0 inset-x-0 z-40 bg-slate-900/95 backdrop-blur-lg border-t border-slate-800 px-2 pt-1.5 pb-safe shadow-2xl print:hidden">
          <div className="max-w-lg mx-auto grid grid-cols-4 gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('shopping')}
              className={`min-h-[54px] flex flex-col items-center justify-center rounded-xl text-[11px] font-bold transition-all relative ${
                activeTab === 'shopping'
                  ? 'wl-btn-primary bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ShoppingCart className="w-5 h-5 mb-0.5" />
              <span>Shop</span>
              {neededShoppingCount > 0 && (
                <span className="absolute top-1 right-2.5 text-[10px] px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 font-extrabold font-mono">
                  {neededShoppingCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('planner')}
              className={`min-h-[54px] flex flex-col items-center justify-center rounded-xl text-[11px] font-bold transition-all relative ${
                activeTab === 'planner'
                  ? 'wl-btn-primary bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <CalendarDays className="w-5 h-5 mb-0.5" />
              <span>Planner</span>
              {totalMealsPlanned > 0 && (
                <span className="absolute top-1 right-2.5 text-[10px] px-1.5 py-0.2 rounded-full bg-slate-950/70 text-amber-300 font-mono">
                  {totalMealsPlanned}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('pantry')}
              className={`min-h-[54px] flex flex-col items-center justify-center rounded-xl text-[11px] font-bold transition-all relative ${
                activeTab === 'pantry'
                  ? 'wl-btn-primary bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Package className="w-5 h-5 mb-0.5" />
              <span>Larder</span>
              {lowPantryCount > 0 && (
                <span className="absolute top-1.5 right-3.5 w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('recipes')}
              className={`min-h-[54px] flex flex-col items-center justify-center rounded-xl text-[11px] font-bold transition-all ${
                activeTab === 'recipes'
                  ? 'wl-btn-primary bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sparkles className="w-5 h-5 mb-0.5 text-amber-400" />
              <span>Recipes</span>
            </button>
          </div>
        </nav>
      )}
    </>
  );
};
