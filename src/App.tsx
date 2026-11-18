import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { AccountSelector } from './components/AccountSelector';
import { MetricsOverview } from './components/MetricsOverview';
import { PerformanceChartCard } from './components/PerformanceChartCard';
import { EngagementGaugeCard } from './components/EngagementGaugeCard';
import { PostsTable } from './components/PostsTable';
import { EmptyState } from './components/EmptyState';
import { SettingsModal } from './components/SettingsModal';
import { StorageService } from './lib/storage';
import { Account, AccountDashboardData } from './types';
import { AlertCircle, CheckCircle2, ChevronUp } from 'lucide-react';
import { ScrollReveal } from './components/ScrollReveal';
import { CuteSyncAlert } from './components/CuteSyncAlert';
import { DeviceAuthService } from './lib/deviceAuth';
import { DeviceLockScreen } from './components/DeviceLockScreen';
import { formatCompactNumber } from './lib/formatters';

const AUTO_SYNC_MIN_INTERVAL_MS = 2 * 60 * 1000; // 2 minutes safety guard against rapid F5 spam
const LAST_AUTO_SYNC_KEY = 'tiktok_monitor_last_auto_sync';

export const App: React.FC = () => {
  const [isDeviceAuthorized, setIsDeviceAuthorized] = useState<boolean | null>(null);
  const [settingsInitialTab, setSettingsInitialTab] = useState<'accounts' | 'usage' | 'api' | 'security'>('accounts');
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [dashboardData, setDashboardData] = useState<AccountDashboardData | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncProgress, setSyncProgress] = useState<string>('');
  const [syncDetails, setSyncDetails] = useState<{
    isOpen: boolean;
    type: 'all' | 'single' | 'auto';
    currentAccountName: string;
    currentUsername: string;
    currentIndex: number;
    totalAccounts: number;
    stepMessage: string;
  }>({
    isOpen: false,
    type: 'all',
    currentAccountName: '',
    currentUsername: '',
    currentIndex: 1,
    totalAccounts: 1,
    stepMessage: '',
  });
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showBackToTop, setShowBackToTop] = useState<boolean>(false);
  const [scrollY, setScrollY] = useState<number>(0);
  const [currentNavTab, setCurrentNavTab] = useState<'dashboard' | 'posts'>('dashboard');

  const handleTabChange = (tab: 'dashboard' | 'posts') => {
    setCurrentNavTab(tab);
    if (tab === 'posts') {
      setTimeout(() => {
        const el = document.getElementById('postingan-terbaru');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 50);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const handleScroll = () => {
      setScrollY(window.scrollY);
      setShowBackToTop(window.scrollY > 280);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Auto-Sync every time website is opened
  const triggerAutoSyncOnOpen = async (accList: Account[], targetId: string) => {
    const usage = StorageService.getMonthlyUsage();
    if (usage.isBudgetExceeded) return;

    const now = Date.now();
    const lastSyncStr = localStorage.getItem(LAST_AUTO_SYNC_KEY);

    // Only skip if a sync ran less than 2 minutes ago (prevents duplicate spam on accidental double refresh)
    if (lastSyncStr) {
      const elapsed = now - new Date(lastSyncStr).getTime();
      if (elapsed < AUTO_SYNC_MIN_INTERVAL_MS) {
        return;
      }
    }

    localStorage.setItem(LAST_AUTO_SYNC_KEY, new Date().toISOString());
    setIsSyncing(true);
    setSyncProgress('Auto-sync: Mengambil data terbaru...');
    setSyncDetails({
      isOpen: true,
      type: 'auto',
      currentAccountName: accList[0]?.display_name || '',
      currentUsername: accList[0]?.username || '',
      currentIndex: 1,
      totalAccounts: accList.length,
      stepMessage: 'Auto-sync: Mengambil data terbaru...',
    });

    try {
      await StorageService.triggerSyncAll((accName, curr, total, username, stepMsg) => {
        setSyncProgress(`Auto-sync: ${accName} (${curr}/${total})...`);
        setSyncDetails({
          isOpen: true,
          type: 'auto',
          currentAccountName: accName,
          currentUsername: username || '',
          currentIndex: curr,
          totalAccounts: total,
          stepMessage: stepMsg || `Mengambil data ${accName}...`,
        });
      });

      const refreshed = StorageService.getAccounts();
      setAccounts(refreshed);
      loadDashboard(targetId);
      showToast('success', 'Auto-sync selesai: Seluruh data akun telah diperbarui');
    } catch (err: unknown) {
      console.error('Auto-sync on open notice:', err);
    } finally {
      setIsSyncing(false);
      setSyncProgress('');
    }
  };

  // Load initial accounts and trigger auto-sync on open
  const loadAccountsData = () => {
    const accs = StorageService.getAccounts();
    setAccounts(accs);

    if (accs.length > 0) {
      const currentExists = accs.some((a) => a.id === selectedAccountId);
      const targetId = currentExists ? selectedAccountId : accs[0].id;
      setSelectedAccountId(targetId);
      loadDashboard(targetId);

      // Trigger auto-sync whenever the site is opened
      triggerAutoSyncOnOpen(accs, targetId);
    }
  };

  const loadDashboard = (accountId: string) => {
    try {
      const data = StorageService.getDashboardData(accountId);
      setDashboardData(data);
    } catch (err: unknown) {
      console.error(err);
    }
  };

  // Check device authorization on initial mount
  useEffect(() => {
    const checkAuth = async () => {
      const authorized = await DeviceAuthService.isCurrentDeviceAuthorized();
      setIsDeviceAuthorized(authorized);
      if (authorized) {
        loadAccountsData();
      }
    };
    checkAuth();
  }, []);

  const handleDeviceAuthorized = () => {
    setIsDeviceAuthorized(true);
    loadAccountsData();
    showToast('success', 'Perangkat berhasil diverifikasi. Selamat datang!');
  };

  const handleLockDevice = () => {
    DeviceAuthService.lockCurrentDevice();
    setIsDeviceAuthorized(false);
  };

  const handleOpenSettings = (tab: 'accounts' | 'usage' | 'api' | 'security' = 'accounts') => {
    setSettingsInitialTab(tab);
    setIsSettingsOpen(true);
  };

  const handleSelectAccount = (id: string) => {
    setSelectedAccountId(id);
    loadDashboard(id);
  };

  const showToast = (type: 'success' | 'error', text: string) => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleDismissSyncAlert = React.useCallback(() => {
    setSyncDetails((prev) => ({ ...prev, isOpen: false }));
  }, []);

  // Trigger sync for currently selected account
  const handleTriggerSync = async () => {
    if (!selectedAccountId || isSyncing) return;

    const currentAcc = accounts.find((a) => a.id === selectedAccountId);
    setIsSyncing(true);
    setSyncProgress('Menghubungkan ke Apify...');
    setSyncDetails({
      isOpen: true,
      type: 'single',
      currentAccountName: currentAcc?.display_name || '',
      currentUsername: currentAcc?.username || '',
      currentIndex: 1,
      totalAccounts: 1,
      stepMessage: 'Menghubungkan ke Apify...',
    });

    try {
      const updated = await StorageService.triggerSync(selectedAccountId, (msg) => {
        setSyncProgress(msg);
        setSyncDetails((prev) => ({
          ...prev,
          stepMessage: msg,
        }));
      });
      setDashboardData(updated);
      setAccounts(StorageService.getAccounts());
      showToast('success', `Berhasil memperbarui data @${updated.account.username}`);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Gagal mengambil data';
      showToast('error', errorMsg);
    } finally {
      setIsSyncing(false);
      setSyncProgress('');
    }
  };

  // Trigger sync for all accounts sequentially
  const handleTriggerSyncAll = async () => {
    if (isSyncing) return;

    setIsSyncing(true);
    setSyncProgress('Memulai sinkronisasi seluruh akun...');
    setSyncDetails({
      isOpen: true,
      type: 'all',
      currentAccountName: accounts[0]?.display_name || '',
      currentUsername: accounts[0]?.username || '',
      currentIndex: 1,
      totalAccounts: accounts.length,
      stepMessage: 'Memulai sinkronisasi seluruh akun...',
    });

    try {
      await StorageService.triggerSyncAll((accName, curr, total, username, stepMsg) => {
        setSyncProgress(`Mengambil ${accName} (${curr}/${total})...`);
        setSyncDetails({
          isOpen: true,
          type: 'all',
          currentAccountName: accName,
          currentUsername: username || '',
          currentIndex: curr,
          totalAccounts: total,
          stepMessage: stepMsg || `Mengambil data ${accName}...`,
        });
      });

      localStorage.setItem(LAST_AUTO_SYNC_KEY, new Date().toISOString());
      setAccounts(StorageService.getAccounts());
      loadDashboard(selectedAccountId);
      showToast('success', 'Berhasil memperbarui data seluruh akun!');
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Gagal sinkronisasi';
      showToast('error', errorMsg);
    } finally {
      setIsSyncing(false);
      setSyncProgress('');
    }
  };

  const usage = StorageService.getMonthlyUsage();

  // If device is not authorized, render DeviceLockScreen
  if (isDeviceAuthorized === false) {
    return <DeviceLockScreen onAuthorized={handleDeviceAuthorized} />;
  }

  // Loading state while checking device auth
  if (isDeviceAuthorized === null) {
    return (
      <div className="min-h-screen bg-[#f4f6fb] flex items-center justify-center p-4">
        <div className="flex flex-col items-center space-y-3">
          <div className="w-10 h-10 border-3 border-blue-600/20 border-t-blue-600 rounded-full animate-spin" />
          <span className="text-xs font-bold text-slate-500 font-mono tracking-wider">
            Memverifikasi Perangkat...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f6fb] text-slate-900 flex flex-col font-sans selection:bg-blue-600 selection:text-white relative overflow-x-hidden">
      {/* Dynamic Background Ambient Glow (Reacts to Scroll & Drifts Smoothly) */}
      <div
        className="fixed top-0 left-1/4 w-[520px] h-[520px] bg-blue-500/6 rounded-full blur-3xl pointer-events-none transition-transform duration-700 ease-out -z-10 animate-ambient-1"
        style={{ transform: `translate3d(0, ${scrollY * 0.1}px, 0)` }}
      />
      <div
        className="fixed top-1/3 right-10 w-[440px] h-[440px] bg-amber-400/8 rounded-full blur-3xl pointer-events-none transition-transform duration-700 ease-out -z-10 animate-ambient-2"
        style={{ transform: `translate3d(0, ${-scrollY * 0.08}px, 0)` }}
      />
      <div
        className="fixed bottom-10 left-10 w-[380px] h-[380px] bg-indigo-500/5 rounded-full blur-3xl pointer-events-none -z-10 animate-ambient-1"
      />

      {/* Top Navbar */}
      <Header
        currentTab={currentNavTab}
        onTabChange={handleTabChange}
        onOpenSettings={handleOpenSettings}
      />

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 flex-1 w-full">
        {/* Toast Notification */}
        {toastMessage && (
          <div
            className={`fixed bottom-6 right-6 z-50 flex items-center space-x-2.5 px-4 py-3 rounded-2xl shadow-xl border text-xs font-semibold transition-all duration-300 animate-scale-in ${
              toastMessage.type === 'success'
                ? 'bg-white text-emerald-700 border-2 border-slate-900 shadow-[4px_4px_0px_#0f172a]'
                : 'bg-white text-rose-700 border-2 border-slate-900 shadow-[4px_4px_0px_#0f172a]'
            }`}
          >
            {toastMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 animate-bounce" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 animate-bounce" />
            )}
            <span>{toastMessage.text}</span>
          </div>
        )}

        {/* Mobile View Switcher Pill */}
        <div className="flex md:hidden items-center p-1 bg-amber-50/90 border-2 border-slate-900 rounded-2xl shadow-[3px_3px_0px_#0f172a] text-xs font-bold w-full">
          <button
            onClick={() => handleTabChange('dashboard')}
            className={`flex-1 py-2 rounded-xl transition-all duration-150 text-center cursor-pointer btn-tactile ${
              currentNavTab === 'dashboard'
                ? 'bg-slate-950 text-amber-300 font-black shadow-xs scale-[1.02]'
                : 'text-slate-700 hover:text-slate-950 hover:bg-amber-100/60'
            }`}
          >
            📊 Dashboard
          </button>
          <button
            onClick={() => handleTabChange('posts')}
            className={`flex-1 py-2 rounded-xl transition-all duration-150 flex items-center justify-center space-x-1.5 cursor-pointer btn-tactile ${
              currentNavTab === 'posts'
                ? 'bg-slate-950 text-amber-300 font-black shadow-xs scale-[1.02]'
                : 'text-slate-700 hover:text-slate-950 hover:bg-amber-100/60'
            }`}
          >
            <span>🎬 Postingan Terbaru</span>
            <span className={`px-1.5 py-0.2 rounded-md text-[10px] font-mono font-black transition-transform duration-200 ${
              currentNavTab === 'posts' ? 'bg-[#FFC72C] text-slate-950 scale-105' : 'bg-amber-200 text-slate-900 border border-slate-900/40'
            }`}>
              10
            </span>
          </button>
        </div>

        {/* 1. Account Selector Header & Chips (Boltshift Title & Segment Controls) */}
        <ScrollReveal direction="down" duration={500} distance={16}>
          <AccountSelector
            accounts={accounts}
            selectedAccountId={selectedAccountId}
            onSelectAccount={handleSelectAccount}
            onAddNewAccount={() => setIsSettingsOpen(true)}
            isSyncing={isSyncing}
            syncProgressMessage={syncProgress}
            isBudgetExceeded={usage.isBudgetExceeded}
            onTriggerSync={handleTriggerSync}
            onTriggerSyncAll={handleTriggerSyncAll}
          />
        </ScrollReveal>

        {/* 2. Content: Empty State or Active Dashboard */}
        {dashboardData && !dashboardData.latestSnapshot && dashboardData.posts.length === 0 ? (
          <EmptyState
            account={dashboardData.account}
            onTriggerSync={handleTriggerSync}
            isSyncing={isSyncing}
          />
        ) : dashboardData ? (
          currentNavTab === 'posts' ? (
            /* Dedicated 10 Postingan Terbaru View */
            <div key={`posts-${selectedAccountId}`} className="space-y-6 animate-page-enter">
              {/* Quick Summary Cards for 10 Posts */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white border-2 border-slate-900 rounded-2xl p-3.5 shadow-[3px_3px_0px_#0f172a] card-tactile-lift animate-fade-in-up [animation-delay:40ms]">
                  <div className="text-[10px] font-black text-slate-500 uppercase">Total Views 10 Konten</div>
                  <div className="text-xl font-black text-slate-950 font-mono mt-0.5">
                    {formatCompactNumber(dashboardData.posts.slice(0, 10).reduce((sum, p) => sum + (p.current_play_count ?? 0), 0))}
                  </div>
                  <div className="text-[10px] text-amber-700 font-bold mt-0.5">Akumulasi tayangan</div>
                </div>

                <div className="bg-white border-2 border-slate-900 rounded-2xl p-3.5 shadow-[3px_3px_0px_#0f172a] card-tactile-lift animate-fade-in-up [animation-delay:80ms]">
                  <div className="text-[10px] font-black text-slate-500 uppercase">Total Likes 10 Konten</div>
                  <div className="text-xl font-black text-rose-600 font-mono mt-0.5">
                    {formatCompactNumber(dashboardData.posts.slice(0, 10).reduce((sum, p) => sum + (p.current_digg_count ?? 0), 0))}
                  </div>
                  <div className="text-[10px] text-rose-700 font-bold mt-0.5">Suka terkumpul</div>
                </div>

                <div className="bg-white border-2 border-slate-900 rounded-2xl p-3.5 shadow-[3px_3px_0px_#0f172a] card-tactile-lift animate-fade-in-up [animation-delay:120ms]">
                  <div className="text-[10px] font-black text-slate-500 uppercase">Rata-rata Views</div>
                  <div className="text-xl font-black text-amber-600 font-mono mt-0.5">
                    {formatCompactNumber(
                      dashboardData.posts.length > 0
                        ? Math.round(dashboardData.posts.slice(0, 10).reduce((sum, p) => sum + (p.current_play_count ?? 0), 0) / Math.min(10, dashboardData.posts.length))
                        : 0
                    )}
                  </div>
                  <div className="text-[10px] text-slate-500 font-medium mt-0.5">Per video sampel</div>
                </div>

                <div className="bg-white border-2 border-slate-900 rounded-2xl p-3.5 shadow-[3px_3px_0px_#0f172a] card-tactile-lift animate-fade-in-up [animation-delay:160ms]">
                  <div className="text-[10px] font-black text-slate-500 uppercase">Status Pantau</div>
                  <div className="text-sm font-black text-emerald-800 mt-1 flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span>10 Konten Terkini</span>
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono mt-0.5">@{dashboardData.account.username}</div>
                </div>
              </div>

              {/* The 10 Posts Table / Grid */}
              <PostsTable
                posts={dashboardData.posts.slice(0, 10)}
                title="10 Postingan Terakhir"
                subtitle={`Menampilkan 10 konten publik paling baru dari @${dashboardData.account.username}`}
              />
            </div>
          ) : (
            /* Full Dashboard Overview */
            <div key={selectedAccountId} className="space-y-6 animate-page-enter">
              {/* 4-KPI Boltshift Metrics Row */}
              <ScrollReveal direction="up" duration={600} distance={20}>
                <MetricsOverview
                  latestSnapshot={dashboardData.latestSnapshot}
                  previousSnapshot={dashboardData.previousSnapshot}
                  followersDiff={dashboardData.followersDiff}
                  posts={dashboardData.posts}
                />
              </ScrollReveal>

              {/* Middle Section: Performance Chart (2 Cols) + Radial Engagement Meter (1 Col) */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <ScrollReveal direction="up" duration={650} delay={80} distance={24} className="lg:col-span-2">
                  <PerformanceChartCard
                    snapshotsHistory={dashboardData.snapshotsHistory}
                    posts={dashboardData.posts}
                  />
                </ScrollReveal>
                <ScrollReveal direction="up" duration={650} delay={160} distance={24} className="lg:col-span-1">
                  <EngagementGaugeCard posts={dashboardData.posts} />
                </ScrollReveal>
              </div>

              {/* Monitored Posts Data Table */}
              <PostsTable posts={dashboardData.posts.slice(0, 10)} />
            </div>
          )
        ) : null}
      </main>

      {/* Floating Back to Top Button */}
      {showBackToTop && (
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-6 left-6 z-40 p-3.5 rounded-2xl bg-slate-950 hover:bg-[#FFC72C] hover:text-slate-950 text-amber-300 border-2 border-slate-900 shadow-[3px_3px_0px_#0f172a] hover:shadow-[4px_4px_0px_#0f172a] backdrop-blur-xs transition-all duration-200 btn-tactile btn-bounce animate-float cursor-pointer group"
          title="Kembali ke atas"
        >
          <ChevronUp className="w-5 h-5 transition-transform duration-200 group-hover:-translate-y-1" />
        </button>
      )}

      {/* Footer */}
      <footer className="border-t border-slate-200/80 bg-white py-4 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span className="font-medium text-slate-600">TikTok Monitor • Mode Hemat</span>
          <span className="font-mono text-slate-400">Penyedia: Apify Scraper • Zona: WIB</span>
        </div>
      </footer>

      {/* Cute Interactive Mascot Waiting Alert */}
      <CuteSyncAlert
        isOpen={syncDetails.isOpen}
        isSyncing={isSyncing}
        type={syncDetails.type}
        currentAccountName={syncDetails.currentAccountName}
        currentUsername={syncDetails.currentUsername}
        currentIndex={syncDetails.currentIndex}
        totalAccounts={syncDetails.totalAccounts}
        stepMessage={syncDetails.stepMessage}
        onDismiss={handleDismissSyncAlert}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        accounts={accounts}
        onAccountsUpdated={loadAccountsData}
        onLockDevice={handleLockDevice}
        initialTab={settingsInitialTab}
      />
    </div>
  );
};
