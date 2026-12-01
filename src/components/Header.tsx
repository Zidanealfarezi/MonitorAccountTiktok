import React, { useState, useEffect } from 'react';
import { Sparkles, Settings, ShieldCheck, Database } from 'lucide-react';
import { StorageService } from '../lib/storage';
import { formatCurrencyUsd } from '../lib/formatters';
import { DeviceAuthService } from '../lib/deviceAuth';

interface HeaderProps {
  onOpenSettings: (tab?: 'accounts' | 'usage' | 'api' | 'security') => void;
  currentTab?: 'dashboard' | 'posts' | 'accounts' | 'usage';
  onTabChange?: (tab: 'dashboard' | 'posts') => void;
  postsCount?: number;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenSettings,
  currentTab = 'dashboard',
  onTabChange,
  postsCount = 0,
}) => {
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const totalHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (totalHeight > 0) {
        const progress = Math.min(100, Math.max(0, (window.scrollY / totalHeight) * 100));
        setScrollProgress(progress);
      }
      setIsScrolled(window.scrollY > 20);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const usage = StorageService.getMonthlyUsage();
  const config = StorageService.getConfig();
  const budgetPercent = Math.min(100, Math.round((usage.totalChargedUsd / config.monthlyBudgetCapUsd) * 100));
  const currentDevice = DeviceAuthService.getOrInitCurrentDeviceInfo();

  return (
    <header className={`bg-white/95 backdrop-blur-md sticky top-0 z-40 transition-all duration-300 ${
      isScrolled ? 'shadow-md shadow-slate-900/5 border-b-2 border-slate-900' : 'border-b-2 border-slate-200'
    }`}>
      {/* Dynamic Scroll Progress Bar in Saweria Amber */}
      <div
        className="h-[3px] bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 shadow-xs shadow-amber-500/40 absolute bottom-0 left-0 transition-all duration-100 ease-out z-50"
        style={{ width: `${scrollProgress}%` }}
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
        {/* Brand */}
        <div className="flex items-center space-x-3 xl:space-x-4 min-w-0">
          <div className="flex items-center space-x-2 group cursor-pointer shrink-0" onClick={() => onTabChange?.('dashboard')}>
            <div className="w-9 h-9 rounded-xl bg-[#FFC72C] border-2 border-slate-900 flex items-center justify-center text-slate-950 shadow-[2px_2px_0px_#0f172a] group-hover:rotate-6 group-hover:scale-105 transition-all duration-200">
              <Sparkles className="w-4 h-4 fill-slate-950 icon-wiggle" />
            </div>
            <div className="flex items-center space-x-2">
              <span className="text-sm xl:text-base font-black tracking-tight text-slate-900 group-hover:text-amber-600 transition-colors whitespace-nowrap">TikTok Monitor</span>
            </div>
          </div>

          {/* Center Pill Tabs (Saweria Neo-Brutal Pop Style) */}
          <nav className="hidden xl:flex items-center space-x-1 bg-amber-50/70 p-1 rounded-2xl border-2 border-slate-900 text-xs font-bold shadow-[2px_2px_0px_#0f172a] whitespace-nowrap shrink-0">
            <button
              onClick={() => onTabChange?.('dashboard')}
              className={`px-2.5 xl:px-3 py-1.5 rounded-xl transition-all duration-150 cursor-pointer btn-tactile whitespace-nowrap ${
                currentTab === 'dashboard'
                  ? 'bg-slate-950 text-amber-300 shadow-xs font-black'
                  : 'text-slate-700 hover:text-slate-950 hover:bg-white/70'
              }`}
            >
              Dashboard
            </button>
            <button
              onClick={() => onTabChange?.('posts')}
              className={`px-2.5 xl:px-3 py-1.5 rounded-xl transition-all duration-150 flex items-center space-x-1.5 cursor-pointer btn-tactile group whitespace-nowrap ${
                currentTab === 'posts'
                  ? 'bg-slate-950 text-amber-300 shadow-xs font-black'
                  : 'text-slate-700 hover:text-slate-950 hover:bg-white/70'
              }`}
            >
              <span>Postingan Terbaru</span>
              <span className={`px-1.5 py-0.2 rounded-md text-[10px] font-mono font-black transition-transform duration-200 group-hover:scale-110 ${
                currentTab === 'posts'
                  ? 'bg-[#FFC72C] text-slate-950'
                  : 'bg-amber-100 text-slate-900 border border-slate-900/40'
              }`}>
                {postsCount}
              </span>
            </button>
            <button
              onClick={() => onOpenSettings('accounts')}
              className="px-2.5 xl:px-3 py-1.5 rounded-xl text-slate-700 hover:text-slate-950 hover:bg-white/80 transition-all duration-150 cursor-pointer btn-bounce whitespace-nowrap"
            >
              Kelola Akun
            </button>
            <button
              onClick={() => onOpenSettings('usage')}
              className="px-2.5 xl:px-3 py-1.5 rounded-xl text-slate-700 hover:text-slate-950 hover:bg-white/80 transition-all duration-150 cursor-pointer btn-bounce whitespace-nowrap"
            >
              Biaya & Kuota
            </button>
            <button
              onClick={() => onOpenSettings('security')}
              className="px-2.5 xl:px-3 py-1.5 rounded-xl text-slate-700 hover:text-slate-950 hover:bg-white/80 transition-all duration-150 cursor-pointer btn-bounce whitespace-nowrap"
            >
              Perangkat
            </button>
          </nav>
        </div>

        {/* Right Info & Actions */}
        <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0">
          {/* Device Whitelisted Pill */}
          <button
            onClick={() => onOpenSettings('security')}
            className="hidden sm:flex items-center space-x-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-100 hover:bg-emerald-200 border-2 border-slate-900 text-slate-900 shadow-[2px_2px_0px_#0f172a] hover:shadow-[3px_3px_0px_#0f172a] transition-all duration-150 cursor-pointer btn-tactile group whitespace-nowrap"
            title="Perangkat ini resmi terdaftar & terlindungi (Klik untuk kelola)"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 icon-wiggle shrink-0" />
            <span className="text-[11px] font-mono font-black">{currentDevice.deviceId}</span>
          </button>

          {/* Apify Budget Pill */}
          <div
            className="hidden sm:flex items-center space-x-2 px-2.5 py-1.5 rounded-xl bg-white hover:bg-amber-50/50 border-2 border-slate-900 shadow-[2px_2px_0px_#0f172a] hover:shadow-[3px_3px_0px_#0f172a] transition-all duration-150 text-xs font-bold cursor-default whitespace-nowrap"
            title={`Pemakaian Apify bulan ${usage.billingCycle}: ${formatCurrencyUsd(usage.totalChargedUsd)} / ${formatCurrencyUsd(config.monthlyBudgetCapUsd)}`}
          >
            <div className="w-10 h-2 bg-slate-100 border border-slate-900 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  usage.isBudgetExceeded ? 'bg-rose-500' : usage.isNearWarning ? 'bg-amber-400' : 'bg-[#FFC72C]'
                }`}
                style={{ width: `${budgetPercent}%` }}
              />
            </div>
            <span className="font-mono text-[11px] font-black text-slate-900">
              {formatCurrencyUsd(usage.totalChargedUsd)}
            </span>
          </div>

          {/* Mode Pill */}
          <div className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-amber-50/40 border-2 border-slate-900 shadow-[2px_2px_0px_#0f172a] text-slate-900 transition-all duration-150 whitespace-nowrap">
            {config.isMockMode ? (
              <>
                <Database className="w-3.5 h-3.5 text-amber-500 animate-pulse shrink-0" />
                <span className="text-amber-900 hidden sm:inline font-bold">Demo</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="text-slate-900 font-bold hidden sm:inline">Apify Live</span>
              </>
            )}
          </div>

          {/* Settings Button */}
          <button
            onClick={() => onOpenSettings()}
            className="w-9 h-9 rounded-xl bg-white hover:bg-[#FFC72C] text-slate-900 border-2 border-slate-900 shadow-[2px_2px_0px_#0f172a] hover:shadow-[3px_3px_0px_#0f172a] flex items-center justify-center transition-all duration-150 cursor-pointer btn-tactile group shrink-0"
            title="Pengaturan"
          >
            <Settings className="w-4 h-4 icon-spin-hover" />
          </button>

          {/* User Profile Pill */}
          <div className="hidden lg:flex items-center space-x-2 pl-0.5 group cursor-default whitespace-nowrap" title="Owner Dashboard • TikTok Analytics">
            <div className="w-8 h-8 rounded-xl bg-slate-950 text-amber-300 border-2 border-slate-900 shadow-[2px_2px_0px_#0f172a] group-hover:scale-105 group-hover:rotate-[-6deg] transition-all duration-200 flex items-center justify-center text-xs font-black">
              Z
            </div>
            <div className="hidden 2xl:block text-left text-xs leading-tight">
              <div className="font-black text-slate-900">Owner Dashboard</div>
              <div className="text-[10px] text-slate-500 font-mono font-medium">TikTok Analytics</div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
