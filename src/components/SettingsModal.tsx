import React, { useState } from 'react';
import {
  X,
  UserPlus,
  Trash2,
  Sliders,
  RotateCcw,
  CheckCircle,
  ShieldCheck,
  Lock,
  Smartphone,
  Laptop,
  Monitor,
  KeyRound,
  AlertTriangle,
  LogOut,
  Sparkles,
  Activity,
  AlertOctagon,
  History,
} from 'lucide-react';
import { Account, AppConfig, DeviceAuthRecord, DeviceType, DeviceAccessLog } from '../types';
import { StorageService } from '../lib/storage';
import { formatCurrencyUsd, formatDateWIB } from '../lib/formatters';
import { getSupabaseClient } from '../lib/supabase';
import { DeviceAuthService } from '../lib/deviceAuth';
import { getApifyAccountLimits } from '../lib/apify';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  accounts: Account[];
  onAccountsUpdated: () => void;
  onLockDevice?: () => void;
  initialTab?: 'accounts' | 'usage' | 'api' | 'security';
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  accounts,
  onAccountsUpdated,
  onLockDevice,
  initialTab = 'accounts',
}) => {
  const [activeTab, setActiveTab] = useState<'accounts' | 'usage' | 'api' | 'security'>(initialTab);

  React.useEffect(() => {
    if (isOpen) {
      if (initialTab) setActiveTab(initialTab);
      setConfig(StorageService.getConfig());
      setApifyCheckState({ status: 'idle', message: '' });
    }
  }, [isOpen, initialTab]);

  // Security Tab State
  const [registeredDevices, setRegisteredDevices] = useState<DeviceAuthRecord[]>(
    DeviceAuthService.getAllRegisteredDevices()
  );
  const currentDeviceInfo = DeviceAuthService.getOrInitCurrentDeviceInfo();
  const currentAuth = DeviceAuthService.getCurrentDeviceRecord();
  const [accessLogs, setAccessLogs] = useState<DeviceAccessLog[]>(
    DeviceAuthService.getAccessLogs()
  );

  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinMessage, setPinMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isUpdatingPin, setIsUpdatingPin] = useState(false);

  // New Account Form State
  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [accountError, setAccountError] = useState('');

  // Config State
  const [config, setConfig] = useState<AppConfig>(StorageService.getConfig());
  const [configSaved, setConfigSaved] = useState(false);
  const [testSupabaseState, setTestSupabaseState] = useState<{ status: 'idle' | 'loading' | 'success' | 'error'; message: string }>({
    status: 'idle',
    message: '',
  });
  const [pushSupabaseState, setPushSupabaseState] = useState<{ status: 'idle' | 'loading' | 'success' | 'error'; message: string }>({
    status: 'idle',
    message: '',
  });
  const [apifyCheckState, setApifyCheckState] = useState<{ status: 'idle' | 'loading' | 'success' | 'error'; message: string }>({
    status: 'idle',
    message: '',
  });

  if (!isOpen) return null;

  const usage = StorageService.getMonthlyUsage();
  const ledger = StorageService.getUsageLedger();

  // Add Account Handler
  const handleAddAccount = (e: React.FormEvent) => {
    e.preventDefault();
    setAccountError('');

    if (!newUsername.trim()) {
      setAccountError('Username TikTok wajib diisi');
      return;
    }

    try {
      StorageService.addAccount(newUsername, newDisplayName);
      setNewUsername('');
      setNewDisplayName('');
      onAccountsUpdated();
    } catch (err: unknown) {
      setAccountError(err instanceof Error ? err.message : 'Gagal menambahkan akun');
    }
  };

  // Delete Account Handler
  const handleDeleteAccount = (id: string, name: string) => {
    if (confirm(`Hapus akun @${name} dari daftar pantauan? Seluruh riwayat pengamatan lokal akan ikut terhapus.`)) {
      StorageService.deleteAccount(id);
      onAccountsUpdated();
    }
  };

  // Save Config Handler
  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    StorageService.saveConfig(config);
    setConfigSaved(true);
    setTimeout(() => setConfigSaved(false), 2500);
  };

  // Test Supabase Connection
  const handleTestSupabase = async () => {
    setTestSupabaseState({ status: 'loading', message: 'Mencoba koneksi ke Supabase...' });
    try {
      const client = getSupabaseClient();
      if (!client) {
        throw new Error('Supabase URL atau Anon Key belum diisi');
      }

      const { error } = await client.from('accounts').select('id').limit(1);
      if (error) throw error;

      setTestSupabaseState({
        status: 'success',
        message: 'Koneksi ke Supabase berhasil terhubung!',
      });
    } catch (err: unknown) {
      setTestSupabaseState({
        status: 'error',
        message: err instanceof Error ? err.message : 'Gagal menghubungi Supabase',
      });
    }
  };

  // Push local data to Supabase
  const handlePushToSupabase = async () => {
    setPushSupabaseState({ status: 'loading', message: 'Mengunggah seluruh data lokal ke Supabase...' });
    try {
      await StorageService.pushLocalDataToSupabase();
      setPushSupabaseState({
        status: 'success',
        message: 'Seluruh akun, snapshots, dan postingan berhasil disinkronkan ke Supabase!',
      });
    } catch (err: unknown) {
      setPushSupabaseState({
        status: 'error',
        message: err instanceof Error ? err.message : 'Gagal upload ke Supabase',
      });
    }
  };

  // Check Apify Token & Monthly Quota
  const handleCheckApifyToken = async () => {
    if (!config.apifyApiToken.trim()) {
      setApifyCheckState({ status: 'error', message: 'Apify API Token belum diisi.' });
      return;
    }
    setApifyCheckState({ status: 'loading', message: 'Memeriksa status kuota Apify...' });
    const limits = await getApifyAccountLimits(config.apifyApiToken.trim());
    if (!limits) {
      setApifyCheckState({ status: 'error', message: 'Token Apify tidak valid atau gagal terhubung ke server Apify.' });
      return;
    }
    const resetDate = limits.cycleEndAt ? formatDateWIB(limits.cycleEndAt) : '-';
    if (limits.isLimitReached) {
      setApifyCheckState({
        status: 'error',
        message: `Kuota habis: $${limits.monthlyUsageUsd.toFixed(2)} / $${limits.maxMonthlyUsageUsd.toFixed(2)}. Reset pada ${resetDate}.`,
      });
    } else {
      setApifyCheckState({
        status: 'success',
        message: `Token aktif! Pemakaian siklus ini: $${limits.monthlyUsageUsd.toFixed(2)} / $${limits.maxMonthlyUsageUsd.toFixed(2)} (reset ${resetDate}).`,
      });
    }
  };

  // Reset to seed data
  const handleResetData = () => {
    if (confirm('PERINGATAN: Apakah Anda yakin ingin mereset seluruh data lokal kembali ke bawaan awal?')) {
      StorageService.resetToSeed();
      onAccountsUpdated();
      alert('Data berhasil di-reset ke kondisi awal.');
    }
  };

  // Update Master PIN Handler
  const handleUpdatePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinMessage(null);

    if (newPin !== confirmPin) {
      setPinMessage({ type: 'error', text: 'Konfirmasi password baru tidak cocok.' });
      return;
    }

    if (newPin.trim().length < 6) {
      setPinMessage({ type: 'error', text: 'Password baru minimal harus 6 karakter.' });
      return;
    }

    setIsUpdatingPin(true);
    try {
      const res = await DeviceAuthService.updateMasterPin(oldPin, newPin);
      if (res.success) {
        setPinMessage({ type: 'success', text: 'Password pemilik berhasil diperbarui!' });
        setOldPin('');
        setNewPin('');
        setConfirmPin('');
      } else {
        setPinMessage({ type: 'error', text: res.error || 'Gagal mengubah password' });
      }
    } finally {
      setIsUpdatingPin(false);
    }
  };

  // Revoke device
  const handleRevokeDevice = async (deviceId: string) => {
    if (confirm(`Apakah Anda yakin ingin mencabut izin akses untuk perangkat ${deviceId}?`)) {
      await DeviceAuthService.revokeDevice(deviceId);
      setRegisteredDevices(DeviceAuthService.getAllRegisteredDevices());
      if (deviceId === currentDeviceInfo.deviceId) {
        onLockDevice?.();
        onClose();
      }
    }
  };

  // Lock current device
  const handleLockCurrentDevice = () => {
    if (confirm('Kunci perangkat ini sekarang? Anda akan memerlukan Master PIN untuk masuk kembali.')) {
      DeviceAuthService.lockCurrentDevice();
      onLockDevice?.();
      onClose();
    }
  };

  const renderDeviceIcon = (type: DeviceType) => {
    switch (type) {
      case 'iphone':
      case 'android':
        return <Smartphone className="w-4 h-4 text-indigo-600" />;
      case 'mac':
      case 'windows':
        return <Laptop className="w-4 h-4 text-blue-600" />;
      default:
        return <Monitor className="w-4 h-4 text-slate-600" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4 animate-fade-in overflow-hidden">
      <div className="bg-white border-2 border-slate-900 rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-[6px_6px_0px_#0f172a] overflow-hidden animate-scale-in relative">
        {/* Playful Top Strip */}
        <div className="h-2 w-full bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 border-b border-slate-900" />

        {/* Modal Header */}
        <div className="px-6 py-4 border-b-2 border-slate-900 flex items-center justify-between bg-white">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 bg-[#FFC72C] text-slate-950 border-2 border-slate-900 rounded-xl shadow-[2px_2px_0px_#0f172a]">
              <Sliders className="w-5 h-5 icon-wiggle" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 tracking-tight">Pengaturan Sistem Monitoring</h3>
              <p className="text-xs text-slate-500 font-medium">Kelola akun, batas kuota Apify, dan kredensial API</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl border-2 border-slate-900 text-slate-600 hover:text-slate-950 hover:bg-rose-100 shadow-[2px_2px_0px_#0f172a] transition-all btn-bounce"
            title="Tutup pengaturan"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation (Neo-Brutalist Pill Tabs) */}
        <div className="flex overflow-x-auto border-b-2 border-slate-900 px-4 sm:px-6 py-2.5 bg-amber-50/60 text-xs font-bold gap-2 scrollbar-none shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('accounts')}
            className={`py-2 px-3.5 rounded-xl border-2 border-slate-900 transition-all cursor-pointer btn-tactile whitespace-nowrap shrink-0 ${
              activeTab === 'accounts'
                ? 'bg-slate-950 text-amber-300 font-black shadow-[2px_2px_0px_#0f172a]'
                : 'bg-white text-slate-700 hover:text-slate-950 hover:bg-amber-100/50 shadow-2xs'
            }`}
          >
            Daftar Akun ({accounts.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('usage')}
            className={`py-2 px-3.5 rounded-xl border-2 border-slate-900 transition-all cursor-pointer btn-tactile whitespace-nowrap shrink-0 ${
              activeTab === 'usage'
                ? 'bg-slate-950 text-amber-300 font-black shadow-[2px_2px_0px_#0f172a]'
                : 'bg-white text-slate-700 hover:text-slate-950 hover:bg-amber-100/50 shadow-2xs'
            }`}
          >
            Buku Biaya ({usage.billingCycle})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('api')}
            className={`py-2 px-3.5 rounded-xl border-2 border-slate-900 transition-all cursor-pointer btn-tactile whitespace-nowrap shrink-0 ${
              activeTab === 'api'
                ? 'bg-slate-950 text-amber-300 font-black shadow-[2px_2px_0px_#0f172a]'
                : 'bg-white text-slate-700 hover:text-slate-950 hover:bg-amber-100/50 shadow-2xs'
            }`}
          >
            API & Database
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('security')}
            className={`py-2 px-3.5 rounded-xl border-2 border-slate-900 transition-all cursor-pointer btn-tactile flex items-center space-x-1.5 whitespace-nowrap shrink-0 ${
              activeTab === 'security'
                ? 'bg-slate-950 text-amber-300 font-black shadow-[2px_2px_0px_#0f172a]'
                : 'bg-white text-slate-700 hover:text-slate-950 hover:bg-amber-100/50 shadow-2xs'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Perangkat & Keamanan</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-xs">
          {/* TAB 1: ACCOUNTS */}
          {activeTab === 'accounts' && (
            <div className="space-y-6 animate-page-enter">
              {/* Add Account Form */}
              <form onSubmit={handleAddAccount} className="bg-amber-50/60 border-2 border-slate-900 p-4 rounded-2xl space-y-3 shadow-[2px_2px_0px_#0f172a]">
                <h4 className="font-black text-slate-900 flex items-center space-x-2">
                  <UserPlus className="w-4 h-4 text-amber-700 icon-wiggle" />
                  <span>Tambah Akun TikTok Baru</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Username TikTok (tanpa @)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. intansuarkartika"
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value)}
                      className="w-full bg-white border-2 border-slate-900 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-amber-400 font-mono shadow-2xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Nama Tampilan (Opsional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Intan Suar Kartika"
                      value={newDisplayName}
                      onChange={(e) => setNewDisplayName(e.target.value)}
                      className="w-full bg-white border-2 border-slate-900 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-amber-400 shadow-2xs"
                    />
                  </div>
                </div>

                {accountError && (
                  <p className="text-rose-600 text-[11px] font-bold animate-shake">{accountError}</p>
                )}

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#FFC72C] hover:bg-[#FFB800] text-slate-950 font-black rounded-xl border-2 border-slate-900 shadow-[2px_2px_0px_#0f172a] hover:shadow-[3px_3px_0px_#0f172a] transition-all cursor-pointer btn-tactile btn-shimmer"
                  >
                    Tambah ke Pantauan
                  </button>
                </div>
              </form>

              {/* Accounts List */}
              <div className="space-y-2">
                <h4 className="font-black text-slate-900">Akun yang Sedang Dipantau</h4>
                <div className="divide-y-2 divide-slate-100 border-2 border-slate-900 rounded-2xl overflow-hidden bg-white shadow-[2px_2px_0px_#0f172a]">
                  {accounts.map((acc) => (
                    <div key={acc.id} className="p-3.5 flex items-center justify-between hover:bg-amber-50/40 transition group">
                      <div className="flex items-center space-x-3">
                        {acc.avatar_url ? (
                          <img src={acc.avatar_url} alt="" className="w-8 h-8 rounded-full object-cover ring-1 ring-slate-900 group-hover:scale-105 transition-transform" />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-amber-100 border border-slate-900 flex items-center justify-center text-slate-900 font-black">
                            {acc.display_name.charAt(0)}
                          </div>
                        )}
                        <div>
                          <div className="font-bold text-slate-900">{acc.display_name}</div>
                          <div className="text-[11px] font-mono text-amber-700 font-bold">@{acc.username}</div>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2">
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-900 font-mono font-bold">
                          {acc.last_sync_at ? 'Tersinkron' : 'Belum Ada Data'}
                        </span>
                        <button
                          onClick={() => handleDeleteAccount(acc.id, acc.username)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all cursor-pointer btn-bounce"
                          title="Hapus akun"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: USAGE & LEDGER */}
          {activeTab === 'usage' && (
            <div className="space-y-5 animate-page-enter">
              {/* Cost Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-amber-50/60 border-2 border-slate-900 p-3.5 rounded-2xl shadow-[2px_2px_0px_#0f172a] card-tactile-lift">
                  <div className="text-slate-600 font-bold text-[11px] mb-1">Total Pemakaian Bulan Ini</div>
                  <div className="text-lg font-black text-slate-950 font-mono">
                    {formatCurrencyUsd(usage.totalChargedUsd)}
                  </div>
                  <div className="text-[10px] text-amber-800 font-bold mt-1">Siklus: {usage.billingCycle}</div>
                </div>

                <div className="bg-amber-50/60 border-2 border-slate-900 p-3.5 rounded-2xl shadow-[2px_2px_0px_#0f172a] card-tactile-lift">
                  <div className="text-slate-600 font-bold text-[11px] mb-1">Batas Aplikasi (Cap)</div>
                  <div className="text-lg font-black text-slate-950 font-mono">
                    {formatCurrencyUsd(config.monthlyBudgetCapUsd)}
                  </div>
                  <div className="text-[10px] text-amber-700 font-bold mt-1">Peringatan: {formatCurrencyUsd(config.warningThresholdUsd)}</div>
                </div>

                <div className="bg-amber-50/60 border-2 border-slate-900 p-3.5 rounded-2xl shadow-[2px_2px_0px_#0f172a] card-tactile-lift">
                  <div className="text-slate-600 font-bold text-[11px] mb-1">Kredit Apify Free Tier</div>
                  <div className="text-lg font-black text-emerald-700 font-mono">$5.00 / bln</div>
                  <div className="text-[10px] text-slate-500 font-medium mt-1">Tarif: $3 / 1.000 hasil</div>
                </div>
              </div>

              {/* Usage Ledger Records */}
              <div className="space-y-2">
                <h4 className="font-black text-slate-900">Catatan Pemakaian Apify (Usage Ledger)</h4>
                <div className="border-2 border-slate-900 rounded-2xl overflow-hidden bg-white shadow-[2px_2px_0px_#0f172a]">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-amber-100/70 text-slate-900 uppercase font-black tracking-wider border-b-2 border-slate-900">
                      <tr>
                        <th className="py-2.5 px-3">Waktu (WIB)</th>
                        <th className="py-2.5 px-3">Akun</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-right">Biaya Aktual</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y-2 divide-slate-100 font-mono">
                      {ledger.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-4 text-center text-slate-400 font-sans font-medium">
                            Belum ada entri catatan penggunaan
                          </td>
                        </tr>
                      ) : (
                        ledger.map((item) => (
                          <tr key={item.id} className="hover:bg-amber-50/50 transition">
                            <td className="py-2.5 px-3 text-slate-700">
                              {formatDateWIB(item.created_at)}
                            </td>
                            <td className="py-2.5 px-3 text-amber-800 font-bold">
                              @{item.account_username}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] uppercase font-bold border border-slate-900 ${
                                  item.status === 'finalized'
                                    ? 'bg-emerald-100 text-emerald-900'
                                    : item.status === 'reserved'
                                    ? 'bg-amber-200 text-amber-950'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {item.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-black text-slate-900">
                              {formatCurrencyUsd(item.final_charged_usd)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: API & DATABASE CONFIG */}
          {activeTab === 'api' && (
            <form onSubmit={handleSaveConfig} className="space-y-4 animate-page-enter">
              <div className="bg-amber-50/60 border-2 border-slate-900 p-4 rounded-2xl space-y-4 shadow-[2px_2px_0px_#0f172a]">
                <div className="flex items-center justify-between pb-3 border-b-2 border-slate-900/10">
                  <div>
                    <h4 className="font-black text-slate-900">Mode Simulasi (Demo Mode)</h4>
                    <p className="text-[11px] text-slate-500 font-medium">
                      Aktifkan untuk mencoba dashboard tanpa memotong kredit Apify nyata
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.isMockMode}
                      onChange={(e) => setConfig({ ...config, isMockMode: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-slate-900 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-2 after:border-slate-900 after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#FFC72C] border-2 border-slate-900 shadow-2xs"></div>
                  </label>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-700 font-bold mb-1">
                    Apify API Token (Personal API Token)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="password"
                      placeholder="apify_api_..."
                      value={config.apifyApiToken}
                      onChange={(e) => setConfig({ ...config, apifyApiToken: e.target.value })}
                      className="flex-1 bg-white border-2 border-slate-900 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 font-mono focus:outline-hidden focus:ring-2 focus:ring-amber-400 shadow-2xs"
                    />
                    <button
                      type="button"
                      onClick={handleCheckApifyToken}
                      disabled={apifyCheckState.status === 'loading'}
                      className="px-3.5 py-2 rounded-xl bg-white hover:bg-amber-50 text-slate-900 text-[11px] font-black border-2 border-slate-900 shadow-[2px_2px_0px_#0f172a] transition cursor-pointer shrink-0 btn-tactile"
                    >
                      {apifyCheckState.status === 'loading' ? 'Memeriksa...' : 'Cek Kuota Apify'}
                    </button>
                  </div>
                  {apifyCheckState.message ? (
                    <p
                      className={`text-[11px] mt-1.5 font-bold ${
                        apifyCheckState.status === 'success' ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {apifyCheckState.message}
                    </p>
                  ) : (
                    <p className="text-[10px] text-slate-500 font-medium mt-1">
                      Dibutuhkan jika Simulasi dinonaktifkan untuk memanggil actor Apify langsung.
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] text-slate-700 font-bold mb-1">
                    Supabase Project URL
                  </label>
                  <input
                    type="text"
                    placeholder="https://xyzcompany.supabase.co"
                    value={config.supabaseUrl}
                    onChange={(e) => setConfig({ ...config, supabaseUrl: e.target.value })}
                    className="w-full bg-white border-2 border-slate-900 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 font-mono focus:outline-hidden focus:ring-2 focus:ring-amber-400 shadow-2xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-700 font-bold mb-1">
                    Supabase Anon Key
                  </label>
                  <input
                    type="password"
                    placeholder="eyJhbGciOiJIUzI1NiIsIn..."
                    value={config.supabaseAnonKey}
                    onChange={(e) => setConfig({ ...config, supabaseAnonKey: e.target.value })}
                    className="w-full bg-white border-2 border-slate-900 rounded-xl px-3 py-2 text-slate-900 placeholder-slate-400 font-mono focus:outline-hidden focus:ring-2 focus:ring-amber-400 shadow-2xs"
                  />

                  {/* Supabase Actions */}
                  <div className="flex flex-wrap items-center gap-2 mt-3">
                    <button
                      type="button"
                      onClick={handleTestSupabase}
                      disabled={testSupabaseState.status === 'loading'}
                      className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-amber-50 text-slate-900 text-[11px] font-black border-2 border-slate-900 shadow-[2px_2px_0px_#0f172a] hover:shadow-[3px_3px_0px_#0f172a] transition cursor-pointer btn-tactile"
                    >
                      {testSupabaseState.status === 'loading' ? 'Menguji...' : 'Tes Koneksi Supabase'}
                    </button>
                    <button
                      type="button"
                      onClick={handlePushToSupabase}
                      disabled={pushSupabaseState.status === 'loading'}
                      className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-black border-2 border-slate-900 shadow-[2px_2px_0px_#0f172a] hover:shadow-[3px_3px_0px_#0f172a] transition cursor-pointer btn-tactile btn-shimmer"
                    >
                      {pushSupabaseState.status === 'loading' ? 'Mengunggah...' : 'Upload Data Lokal ke Supabase'}
                    </button>
                  </div>

                  {testSupabaseState.message && (
                    <p
                      className={`text-[11px] mt-2 font-bold ${
                        testSupabaseState.status === 'success' ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {testSupabaseState.message}
                    </p>
                  )}
                  {pushSupabaseState.message && (
                    <p
                      className={`text-[11px] mt-1.5 font-bold ${
                        pushSupabaseState.status === 'success' ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {pushSupabaseState.message}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-700 font-bold mb-1">
                      Batas Anggaran Bulanan (USD)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={config.monthlyBudgetCapUsd}
                      onChange={(e) =>
                        setConfig({ ...config, monthlyBudgetCapUsd: parseFloat(e.target.value) || 4.5 })
                      }
                      className="w-full bg-white border-2 border-slate-900 rounded-xl px-3 py-2 text-slate-900 font-mono focus:outline-hidden focus:ring-2 focus:ring-amber-400 shadow-2xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-700 font-bold mb-1">
                      Maks Biaya per Run (USD)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={config.maxChargePerRunUsd}
                      onChange={(e) =>
                        setConfig({ ...config, maxChargePerRunUsd: parseFloat(e.target.value) || 0.05 })
                      }
                      className="w-full bg-white border-2 border-slate-900 rounded-xl px-3 py-2 text-slate-900 font-mono focus:outline-hidden focus:ring-2 focus:ring-amber-400 shadow-2xs"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={handleResetData}
                  className="inline-flex items-center space-x-1.5 text-rose-600 hover:text-rose-700 text-xs font-bold btn-bounce cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Data ke Bawaan</span>
                </button>

                <div className="flex items-center space-x-3">
                  {configSaved && (
                    <span className="text-emerald-700 font-black flex items-center space-x-1 text-xs animate-scale-in">
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Tersimpan!</span>
                    </span>
                  )}
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-[#FFC72C] hover:bg-[#FFB800] text-slate-950 font-black rounded-xl border-2 border-slate-900 shadow-[3px_3px_0px_#0f172a] hover:shadow-[4px_4px_0px_#0f172a] transition-all cursor-pointer btn-tactile btn-shimmer btn-hero-glow"
                  >
                    Simpan Perubahan
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* TAB 4: SECURITY & DEVICE WHITELIST */}
          {activeTab === 'security' && (
            <div className="space-y-6 animate-page-enter">
              {/* Quick Security KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-2xl bg-white border-2 border-slate-900 shadow-[2px_2px_0px_#0f172a] card-tactile-lift flex items-center space-x-3">
                  <div className="p-2.5 rounded-xl bg-amber-100 text-slate-950 border border-slate-900 shrink-0">
                    <ShieldCheck className="w-5 h-5 text-emerald-700 icon-wiggle" />
                  </div>
                  <div>
                    <div className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Perangkat Resmi</div>
                    <div className="text-base font-black text-slate-900 font-mono">
                      {registeredDevices.filter(d => d.status === 'authorized').length} Perangkat
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-white border-2 border-slate-900 shadow-[2px_2px_0px_#0f172a] card-tactile-lift flex items-center space-x-3">
                  <div className={`p-2.5 rounded-xl border border-slate-900 shrink-0 ${
                    accessLogs.filter(l => l.status === 'failed').length > 0
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}>
                    {accessLogs.filter(l => l.status === 'failed').length > 0 ? (
                      <AlertOctagon className="w-5 h-5 animate-pulse" />
                    ) : (
                      <CheckCircle className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <div className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Percobaan Ditolak</div>
                    <div className={`text-base font-black font-mono ${
                      accessLogs.filter(l => l.status === 'failed').length > 0 ? 'text-rose-600' : 'text-slate-900'
                    }`}>
                      {accessLogs.filter(l => l.status === 'failed').length} Kali
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-white border-2 border-slate-900 shadow-[2px_2px_0px_#0f172a] card-tactile-lift flex items-center space-x-3">
                  <div className="p-2.5 rounded-xl bg-emerald-100 text-emerald-800 border border-slate-900 shrink-0">
                    <Activity className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Status Proteksi</div>
                    <div className="text-base font-black text-emerald-700 flex items-center space-x-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      <span>Aktif & Terkunci</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Intruder Warning Banner if any failed attempts */}
              {accessLogs.filter(l => l.status === 'failed').length > 0 && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border-2 border-slate-900 shadow-[2px_2px_0px_#0f172a] text-rose-900 flex items-start space-x-2.5 text-xs animate-shake">
                  <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Peringatan Keamanan:</strong> Terdeteksi {accessLogs.filter(l => l.status === 'failed').length} kali percobaan akses dengan PIN salah dari perangkat tidak dikenal. Akses mereka telah diblokir secara otomatis.
                  </div>
                </div>
              )}

              {/* Current Device Status Card */}
              <div className="p-4 rounded-2xl bg-amber-50/70 border-2 border-slate-900 shadow-[3px_3px_0px_#0f172a] space-y-3 card-tactile-lift">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center space-x-3">
                    <div className="p-2.5 rounded-xl bg-white shadow-2xs border-2 border-slate-900 shrink-0">
                      {renderDeviceIcon(currentDeviceInfo.deviceType)}
                    </div>
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="font-black text-sm text-slate-900">
                          {currentDeviceInfo.deviceName}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-200 text-slate-950 border border-slate-900 text-[10px] font-black flex items-center space-x-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-ping" />
                          <span>Perangkat Ini Aktif</span>
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-600 mt-0.5">
                        ID: <strong className="text-amber-800 font-black">{currentDeviceInfo.deviceId}</strong>
                        {currentAuth?.registeredAt && (
                          <span className="ml-2 text-slate-500 font-medium">
                            • Terdaftar: {formatDateWIB(currentAuth.registeredAt)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleLockCurrentDevice}
                    className="inline-flex items-center justify-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border-2 border-slate-900 shadow-[2px_2px_0px_#0f172a] hover:shadow-[3px_3px_0px_#0f172a] text-xs font-black transition cursor-pointer shrink-0 btn-tactile"
                    title="Kunci perangkat ini (logout)"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Kunci Perangkat Ini</span>
                  </button>
                </div>
              </div>

              {/* Registered Devices List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-black text-slate-900 text-xs flex items-center space-x-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-700" />
                    <span>Daftar Perangkat Resmi Terdaftar ({registeredDevices.filter(d => d.status === 'authorized').length})</span>
                  </h4>
                  <span className="text-[10px] text-slate-500 font-medium">
                    Hanya perangkat ini yang dapat mengakses dashboard
                  </span>
                </div>

                <div className="border-2 border-slate-900 rounded-2xl overflow-hidden divide-y-2 divide-slate-100 bg-white shadow-[2px_2px_0px_#0f172a]">
                  {registeredDevices.filter((d) => d.status === 'authorized').length === 0 ? (
                    <div className="p-4 text-center text-slate-400 text-xs font-medium">
                      Belum ada perangkat lain yang terdaftar.
                    </div>
                  ) : (
                    registeredDevices
                      .filter((d) => d.status === 'authorized')
                      .map((dev) => {
                        const isCurrent = dev.deviceId === currentDeviceInfo.deviceId;
                        return (
                          <div
                            key={dev.deviceId}
                            className="p-3.5 flex items-center justify-between hover:bg-amber-50/40 transition"
                          >
                            <div className="flex items-center space-x-3">
                              <div className="p-2 rounded-xl bg-amber-50 border border-slate-900 shrink-0">
                                {renderDeviceIcon(dev.deviceType)}
                              </div>
                              <div>
                                <div className="flex items-center space-x-2">
                                  <span className="font-bold text-xs text-slate-900">
                                    {dev.deviceName}
                                  </span>
                                  {isCurrent && (
                                    <span className="px-1.5 py-0.2 rounded bg-amber-200 text-slate-950 border border-slate-900 text-[9px] font-black">
                                      Perangkat Saat Ini
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] font-mono text-slate-500 flex items-center space-x-2 mt-0.5">
                                  <span>{dev.deviceId}</span>
                                  <span>•</span>
                                  <span>Terakhir aktif: {formatDateWIB(dev.lastActiveAt)}</span>
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleRevokeDevice(dev.deviceId)}
                              className="px-2.5 py-1 rounded-xl text-rose-700 hover:bg-rose-50 text-[11px] font-bold border-2 border-slate-900 shadow-2xs hover:shadow-[2px_2px_0px_#0f172a] transition cursor-pointer btn-tactile"
                              title="Cabut izin akses perangkat ini"
                            >
                              Cabut Akses
                            </button>
                          </div>
                        );
                      })
                  )}
                </div>
              </div>

              {/* Real-time Access Audit Log Trail */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-black text-slate-900 text-xs flex items-center space-x-2">
                    <History className="w-4 h-4 text-amber-700" />
                    <span>Riwayat Log Aktivitas & Percobaan Akses ({accessLogs.length})</span>
                  </h4>
                  {accessLogs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        DeviceAuthService.clearAccessLogs();
                        setAccessLogs([]);
                      }}
                      className="text-[11px] font-black text-slate-600 hover:text-slate-950 transition btn-bounce"
                    >
                      Bersihkan Log
                    </button>
                  )}
                </div>

                <div className="border-2 border-slate-900 rounded-2xl overflow-hidden bg-white max-h-56 overflow-y-auto divide-y-2 divide-slate-100 shadow-[2px_2px_0px_#0f172a]">
                  {accessLogs.length === 0 ? (
                    <div className="p-4 text-center text-slate-400 text-xs font-medium">
                      Belum ada riwayat aktivitas akses tercatat.
                    </div>
                  ) : (
                    accessLogs.map((log) => {
                      const isFailed = log.status === 'failed';
                      const isRevoked = log.status === 'revoked';
                      return (
                        <div
                          key={log.id}
                          className={`p-3 flex items-center justify-between transition text-xs ${
                            isFailed ? 'bg-rose-50/70' : 'hover:bg-amber-50/40'
                          }`}
                        >
                          <div className="flex items-center space-x-2.5">
                            <span className="flex-shrink-0">
                              {isFailed ? (
                                <AlertOctagon className="w-4 h-4 text-rose-600 animate-pulse" />
                              ) : isRevoked ? (
                                <AlertTriangle className="w-4 h-4 text-amber-500" />
                              ) : (
                                <CheckCircle className="w-4 h-4 text-emerald-600" />
                              )}
                            </span>
                            <div>
                              <div className="flex items-center space-x-2">
                                <span className={`font-black ${isFailed ? 'text-rose-900' : 'text-slate-900'}`}>
                                  {log.deviceName}
                                </span>
                                <span className="text-[10px] font-mono text-slate-500">
                                  ({log.deviceId})
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-600 mt-0.5">
                                {log.details}
                              </div>
                            </div>
                          </div>

                          <div className="text-right text-[10px] font-mono text-slate-400 shrink-0">
                            {formatDateWIB(log.timestamp)}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Change Master Password Form */}
              <div className="bg-amber-50/60 border-2 border-slate-900 p-4 rounded-2xl space-y-3 shadow-[2px_2px_0px_#0f172a]">
                <h4 className="font-black text-slate-900 text-xs flex items-center space-x-2">
                  <KeyRound className="w-4 h-4 text-amber-700 icon-wiggle" />
                  <span>Ubah Password Pemilik</span>
                </h4>
                <p className="text-[11px] text-slate-600 leading-relaxed font-medium">
                  Password pemilik digunakan saat mendaftarkan HP atau Laptop baru ke sistem ini. Simpan password ini baik-baik.
                </p>

                <form onSubmit={handleUpdatePin} className="space-y-3 pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Password Lama
                      </label>
                      <input
                        type="password"
                        value={oldPin}
                        onChange={(e) => setOldPin(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-white border-2 border-slate-900 rounded-xl px-3 py-2 text-xs font-mono focus:outline-hidden focus:ring-2 focus:ring-amber-400 shadow-2xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Password Baru (min 6 karakter)
                      </label>
                      <input
                        type="password"
                        value={newPin}
                        onChange={(e) => setNewPin(e.target.value)}
                        placeholder="Password Baru"
                        className="w-full bg-white border-2 border-slate-900 rounded-xl px-3 py-2 text-xs font-mono focus:outline-hidden focus:ring-2 focus:ring-amber-400 shadow-2xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Konfirmasi Password Baru
                      </label>
                      <input
                        type="password"
                        value={confirmPin}
                        onChange={(e) => setConfirmPin(e.target.value)}
                        placeholder="Ulangi Password Baru"
                        className="w-full bg-white border-2 border-slate-900 rounded-xl px-3 py-2 text-xs font-mono focus:outline-hidden focus:ring-2 focus:ring-amber-400 shadow-2xs"
                      />
                    </div>
                  </div>

                  {pinMessage && (
                    <div
                      className={`text-xs font-bold p-2.5 rounded-xl border-2 border-slate-900 shadow-2xs ${
                        pinMessage.type === 'success'
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-rose-100 text-rose-900'
                      }`}
                    >
                      {pinMessage.text}
                    </div>
                  )}

                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      disabled={isUpdatingPin || !oldPin || !newPin || !confirmPin}
                      className="px-5 py-2.5 bg-[#FFC72C] hover:bg-[#FFB800] text-slate-950 font-black rounded-xl border-2 border-slate-900 shadow-[2px_2px_0px_#0f172a] hover:shadow-[3px_3px_0px_#0f172a] text-xs transition cursor-pointer btn-tactile btn-shimmer disabled:opacity-50"
                    >
                      {isUpdatingPin ? 'Memperbarui...' : 'Simpan Password Baru'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
