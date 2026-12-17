import { isServerMode } from '../utils/serverApi';
import React, { useEffect, useState } from 'react';
import {
  Building2,
  CreditCard,
  KeyRound,
  LogOut,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  Store,
  Trash2,
  User,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { BUSINESS_CATEGORIES, formatIDR } from '../data/mockData';
import { MonthlyBook, Outlet, UserProfile } from '../types';
import { AnimatedBlueBackdrop } from './AnimatedBlueBackdrop';
import { PWAInstallButton } from './PWAInstallButton';

export type ProfileTab = 'profil' | 'toko' | 'datadiri';

interface ProfileModalProps {
  open: boolean;
  initialTab: ProfileTab;
  profile: UserProfile;
  outlets: Outlet[];
  selectedOutletId: string;
  booksByOutlet: Record<string, MonthlyBook[]>;
  isOnline?: boolean;
  isSyncing?: boolean;
  isDemoMode?: boolean;
  pendingSyncCount?: number;
  onSyncNow?: () => void;
  onClose: () => void;
  onSaveProfile: (updated: UserProfile) => void;
  onSelectOutlet: (id: string) => void;
  onAddOutlet: (name: string, address: string, businessType?: string) => void;
  onUpdateOutletAddress: (outletId: string, address: string) => void;
  onDeleteOutlet: (outletId: string) => void;
  onChangePassword?: (currentPassword: string, newPassword: string) => Promise<void>;
  onDeleteAccount?: (password: string) => Promise<void>;
  onLogout: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  open,
  initialTab,
  profile,
  outlets,
  selectedOutletId,
  booksByOutlet,
  isOnline = true,
  isSyncing = false,
  isDemoMode = false,
  pendingSyncCount = 0,
  onSyncNow,
  onClose,
  onSaveProfile,
  onSelectOutlet,
  onAddOutlet,
  onUpdateOutletAddress,
  onDeleteOutlet,
  onChangePassword,
  onDeleteAccount,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTab>(initialTab);
  const [fullName, setFullName] = useState(profile.fullName);
  const [nik, setNik] = useState(profile.nik ?? '');
  const [businessName, setBusinessName] = useState(profile.businessName);
  const [businessType, setBusinessType] = useState(profile.businessType);
  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone);
  const [city, setCity] = useState(profile.city);

  const [addingStore, setAddingStore] = useState(false);
  const [newStoreName, setNewStoreName] = useState('');
  const [newStoreAddress, setNewStoreAddress] = useState('');
  const [newStoreCategory, setNewStoreCategory] = useState<string>(
    (BUSINESS_CATEGORIES as readonly string[]).includes(profile.businessType)
      ? profile.businessType
      : 'Makanan & Minuman'
  );
  const [customStoreCategory, setCustomStoreCategory] = useState('');
  const [storeFormError, setStoreFormError] = useState<string | null>(null);
  const [editingOutletId, setEditingOutletId] = useState<string | null>(null);
  const [editingOutletAddress, setEditingOutletAddress] = useState('');
  const [confirmDeleteOutletId, setConfirmDeleteOutletId] = useState<string | null>(null);

  const [showPasswordSection, setShowPasswordSection] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const [showDeleteSection, setShowDeleteSection] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const isPresetCategory = (val: string) =>
    (BUSINESS_CATEGORIES as readonly string[]).includes(val);

  const [customBusinessType, setCustomBusinessType] = useState(
    isPresetCategory(profile.businessType) ? '' : profile.businessType
  );

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    setFullName(profile.fullName);
    setNik(profile.nik ?? '');
    setBusinessName(profile.businessName);
    if (isPresetCategory(profile.businessType)) {
      setBusinessType(profile.businessType);
      setCustomBusinessType('');
    } else {
      setBusinessType('Lainnya');
      setCustomBusinessType(profile.businessType);
    }
    setEmail(profile.email);
    setPhone(profile.phone);
    setCity(profile.city);
  }, [profile, open]);

  useEffect(() => {
    if (!open) return;
    setShowPasswordSection(false);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setPasswordError(null);
    setPasswordSuccess(null);
    setShowDeleteSection(false);
    setDeletePassword('');
    setDeleteConfirmText('');
    setDeleteError(null);
  }, [open]);

  if (!open) return null;

  const initials =
    profile.fullName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') || 'UM';

  const totalAllOmzet = outlets.reduce((sum, o) => {
    const books = booksByOutlet[o.id] ?? [];
    return sum + books.reduce((s, b) => s + b.omzet, 0);
  }, 0);

  const handleSaveDataDiri = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedType =
      businessType === 'Lainnya'
        ? customBusinessType.trim() || profile.businessType
        : businessType.trim() || profile.businessType;
    onSaveProfile({
      fullName: fullName.trim() || profile.fullName,
      nik: profile.nik || nik,
      businessName: businessName.trim() || profile.businessName,
      businessType: resolvedType,
      email: email.trim() || profile.email,
      phone: phone.trim() || profile.phone,
      city: city.trim() || profile.city,
    });
  };

  const handleCreateStore = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStoreName.trim()) {
      setStoreFormError('Nama toko atau cabang wajib diisi.');
      return;
    }
    if (!newStoreAddress.trim()) {
      setStoreFormError(
        'Lokasi toko wajib diisi. Jika berjualan dari rumah, Anda dapat memasukkan alamat rumah Anda.'
      );
      return;
    }
    if (newStoreCategory === 'Lainnya' && !customStoreCategory.trim()) {
      setStoreFormError('Tuliskan jenis atau bidang usaha toko baru.');
      return;
    }
    const resolvedCategory =
      newStoreCategory === 'Lainnya' ? customStoreCategory.trim() : newStoreCategory;
    onAddOutlet(newStoreName.trim(), newStoreAddress.trim(), resolvedCategory);
    setNewStoreName('');
    setNewStoreAddress('');
    setCustomStoreCategory('');
    setStoreFormError(null);
    setAddingStore(false);
  };

  const handleSaveOutletAddress = (e: React.FormEvent, outletId: string) => {
    e.preventDefault();
    if (!editingOutletAddress.trim()) return;
    onUpdateOutletAddress(outletId, editingOutletAddress.trim());
    setEditingOutletId(null);
    setEditingOutletAddress('');
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onChangePassword) return;
    setPasswordError(null);
    setPasswordSuccess(null);
    if (newPassword.length < 6) {
      setPasswordError('Kata sandi baru minimal 6 karakter.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }
    setPasswordBusy(true);
    try {
      await onChangePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordSuccess('Kata sandi berhasil diperbarui.');
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Gagal mengubah kata sandi.');
    } finally {
      setPasswordBusy(false);
    }
  };

  const handleDeleteAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onDeleteAccount) return;
    setDeleteError(null);
    if (deleteConfirmText.trim().toUpperCase() !== 'HAPUS') {
      setDeleteError('Ketik HAPUS dengan huruf besar untuk mengonfirmasi penghapusan akun.');
      return;
    }
    if (isServerMode() && !deletePassword) {
      setDeleteError('Masukkan kata sandi akun Anda untuk menghapus akun.');
      return;
    }
    setDeleteBusy(true);
    try {
      await onDeleteAccount(deletePassword);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus akun.');
      setDeleteBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0E234E]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] bg-white rounded-2xl shadow-[0_24px_60px_-15px_rgba(14,35,78,0.42)] border-0 overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="relative overflow-hidden px-5 py-3.5 bg-[linear-gradient(135deg,#0E234E_0%,#153370_50%,#1E40AF_100%)] text-white flex items-center justify-between gap-3 shrink-0">
          <AnimatedBlueBackdrop density="header" />
          <div className="relative z-10 flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white text-[#1E40AF] font-extrabold text-sm flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <h2 id="profile-modal-title" className="text-base font-bold truncate">
                {profile.fullName}
              </h2>
              <p className="text-xs text-blue-100/90 truncate">
                {profile.businessName} · {profile.businessType}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel profil"
            className="relative z-10 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-5 py-2.5 bg-[#F8FAFC] border-b border-slate-200/80 flex items-center gap-1.5 shrink-0 overflow-x-auto">
          {(
            [
              { id: 'profil', label: 'Profil Saya', icon: User },
              { id: 'toko', label: `Toko-Toko Saya (${outlets.length})`, icon: Store },
              { id: 'datadiri', label: 'Data Diri & Usaha', icon: Building2 },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#1E40AF] text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
          {activeTab === 'profil' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE]">
                  <span className="text-[11px] font-semibold text-slate-600 block">
                    Total Toko / Outlet
                  </span>
                  <span className="text-xl font-extrabold text-[#1E40AF] tabular-nums mt-0.5 block">
                    {outlets.length} Toko
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200/80">
                  <span className="text-[11px] font-semibold text-slate-600 block">
                    Akumulasi Omzet Usaha
                  </span>
                  <span className="text-lg font-extrabold text-[#0E234E] tabular-nums mt-0.5 block">
                    {formatIDR(totalAllOmzet)}
                  </span>
                </div>
                <div
                  className={`p-3.5 rounded-xl border ${
                    !isOnline
                      ? 'bg-rose-50/80 border-rose-200'
                      : 'bg-emerald-50/70 border-emerald-200/80'
                  }`}
                >
                  <span
                    className={`text-[11px] font-semibold block ${
                      !isOnline ? 'text-red-600' : 'text-[#00875A]'
                    }`}
                  >
                    Status Pembukuan &amp; PWA
                  </span>
                  <span
                    className={`text-sm font-bold mt-1 inline-flex items-center gap-1.5 ${
                      !isOnline ? 'text-red-600' : 'text-[#00875A]'
                    }`}
                  >
                    {!isOnline ? (
                      <>
                        <span className="relative inline-flex items-center justify-center">
                          <WifiOff className="w-4 h-4 shrink-0 text-red-600 kredika-wifi-offline-blink" />
                          <span
                            aria-hidden="true"
                            className="absolute -bottom-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-red-500 kredika-offline-blink"
                          />
                        </span>
                        <span>Offline ({pendingSyncCount} antre)</span>
                      </>
                    ) : isSyncing ? (
                      <>
                        <RefreshCw className="w-4 h-4 shrink-0 animate-spin" />
                        <span>Menyinkronkan...</span>
                      </>
                    ) : isDemoMode ? (
                      <>
                        <Wifi className="w-4 h-4 shrink-0 text-[#1E40AF]" />
                        <span className="text-[#1E40AF]">Mode Demo Lokal</span>
                      </>
                    ) : (
                      <>
                        <Wifi className="w-4 h-4 shrink-0 text-[#00875A] kredika-wifi-online-blink" />
                        <span>Aktif &amp; Tersinkron</span>
                      </>
                    )}
                  </span>
                </div>
              </div>

              {(!isOnline || pendingSyncCount > 0) && (
                <div className="p-3 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[#0E234E] font-medium">
                    {!isOnline
                      ? 'Anda sedang offline. Perubahan disimpan aman di perangkat dan otomatis tersinkron saat online.'
                      : `${pendingSyncCount} perubahan offline siap disinkronkan sekarang.`}
                  </span>
                  {isOnline && onSyncNow && (
                    <button
                      type="button"
                      onClick={onSyncNow}
                      className="px-3 py-1.5 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-bold cursor-pointer"
                    >
                      Sinkronkan
                    </button>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <PWAInstallButton variant="panel" />
              </div>

              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200/80 space-y-2.5 text-xs">
                <div className="font-bold text-[#0E234E] text-sm">Ringkasan Akun Pemilik</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="flex items-center gap-2 text-slate-600">
                    <User className="w-4 h-4 text-[#1E40AF] shrink-0" />
                    <span className="truncate">
                      <strong className="text-[#0E234E]">{profile.fullName}</strong> (Pemilik)
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600">
                    <CreditCard className="w-4 h-4 text-[#1E40AF] shrink-0" />
                    <span className="truncate font-mono-num">
                      NIK: {profile.nik || '-'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600">
                    <Mail className="w-4 h-4 text-[#1E40AF] shrink-0" />
                    <span className="truncate">{profile.email}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600">
                    <Phone className="w-4 h-4 text-[#1E40AF] shrink-0" />
                    <span className="truncate">{profile.phone}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600 sm:col-span-2">
                    <MapPin className="w-4 h-4 text-[#1E40AF] shrink-0" />
                    <span className="truncate">{profile.city || 'Kota belum diisi'}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('toko')}
                  className="p-3 rounded-xl bg-white border border-slate-200 hover:border-transparent hover:bg-[#EFF6FF]/40 text-left transition-colors cursor-pointer focus:outline-none"
                >
                  <div className="text-xs font-bold text-[#0E234E]">Kelola Toko-Toko Saya</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Pilih cabang aktif, ubah alamat, atau tambah outlet baru
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('datadiri')}
                  className="p-3 rounded-xl bg-white border border-slate-200 hover:border-transparent hover:bg-[#EFF6FF]/40 text-left transition-colors cursor-pointer focus:outline-none"
                >
                  <div className="text-xs font-bold text-[#0E234E]">Ubah Data Diri Saya</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Perbarui nama pemilik, email, no. HP &amp; kota
                  </div>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'toko' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#0E234E]">Daftar Toko &amp; Cabang Anda</h3>
                  <p className="text-[11px] text-slate-500">
                    Semua toko wajib memiliki alamat lengkap untuk laporan &amp; pengajuan bank
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAddingStore((prev) => !prev)}
                  className="px-3 py-1.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF] text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{addingStore ? 'Tutup Form' : 'Tambah Toko'}</span>
                </button>
              </div>

              {addingStore && (
                <form
                  onSubmit={handleCreateStore}
                  className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-2.5"
                >
                  {storeFormError && (
                    <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-[11px] font-semibold text-rose-700">
                      {storeFormError}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      placeholder="Nama Toko / Cabang Baru *"
                      value={newStoreName}
                      onChange={(e) => {
                        setNewStoreName(e.target.value);
                        if (storeFormError) setStoreFormError(null);
                      }}
                      className="h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs text-[#0E234E]"
                    />
                    <select
                      value={newStoreCategory}
                      onChange={(e) => {
                        setNewStoreCategory(e.target.value);
                        if (storeFormError) setStoreFormError(null);
                      }}
                      aria-label="Bidang / Jenis Toko"
                      className="h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs text-[#0E234E]"
                    >
                      {BUSINESS_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                      <option value="Lainnya">Lainnya (Tulis Sendiri)</option>
                    </select>
                  </div>
                  {newStoreCategory === 'Lainnya' && (
                    <input
                      type="text"
                      required
                      placeholder="Tulis jenis toko (contoh: Laundry Kiloan, Fotokopi & ATK...)"
                      value={customStoreCategory}
                      onChange={(e) => {
                        setCustomStoreCategory(e.target.value);
                        if (storeFormError) setStoreFormError(null);
                      }}
                      className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs text-[#0E234E]"
                    />
                  )}
                  <input
                    type="text"
                    required
                    placeholder="Lokasi / Alamat Toko atau Alamat Rumah *"
                    value={newStoreAddress}
                    onChange={(e) => {
                      setNewStoreAddress(e.target.value);
                      if (storeFormError) setStoreFormError(null);
                    }}
                    className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs text-[#0E234E]"
                  />
                  <p className="text-[11px] text-slate-600">
                    Lokasi wajib diisi. Jika usaha dijalankan dari rumah, cantumkan alamat rumah Anda.
                  </p>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setStoreFormError(null);
                        setAddingStore(false);
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-white cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-bold cursor-pointer"
                    >
                      Simpan Toko Baru
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2">
                {outlets.map((outlet) => {
                  const storeBooks = booksByOutlet[outlet.id] ?? [];
                  const storeOmzet = storeBooks.reduce((s, b) => s + b.omzet, 0);
                  const isActive = selectedOutletId === outlet.id;
                  const isEditingAddr = editingOutletId === outlet.id;

                  return (
                    <div
                      key={outlet.id}
                      className={`p-3 rounded-xl border space-y-2 ${
                        isActive
                          ? 'bg-[#EFF6FF] border-[#1E40AF]'
                          : 'bg-white border-slate-200/80'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-[#0E234E] truncate">
                              {outlet.name}
                            </span>
                            {outlet.businessType && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                {outlet.businessType}
                              </span>
                            )}
                            {isActive && (
                              <span className="text-[10px] font-bold text-[#1E40AF]">
                                · Aktif Dipilih
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate mt-0.5">
                            {outlet.address} · Akumulasi Omzet:{' '}
                            <strong className="text-[#0E234E] tabular-nums">
                              {formatIDR(storeOmzet)}
                            </strong>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingOutletId(isEditingAddr ? null : outlet.id);
                              setEditingOutletAddress(outlet.address);
                              setConfirmDeleteOutletId(null);
                            }}
                            title="Ubah alamat toko"
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Alamat</span>
                          </button>
                          <button
                            type="button"
                            disabled={outlets.length <= 1}
                            onClick={() => {
                              setConfirmDeleteOutletId(
                                confirmDeleteOutletId === outlet.id ? null : outlet.id
                              );
                              setEditingOutletId(null);
                            }}
                            title={
                              outlets.length <= 1
                                ? 'Minimal harus menyisakan 1 toko aktif'
                                : `Hapus ${outlet.name}`
                            }
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors ${
                              outlets.length <= 1
                                ? 'bg-slate-100 text-slate-300 cursor-not-allowed'
                                : 'bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer'
                            }`}
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Hapus</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectOutlet(outlet.id);
                              onClose();
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                              isActive
                                ? 'bg-[#1E40AF] text-white'
                                : 'bg-slate-100 hover:bg-slate-200 text-[#0E234E]'
                            }`}
                          >
                            {isActive ? 'Sedang Aktif' : 'Buka Toko Ini'}
                          </button>
                        </div>
                      </div>

                      {confirmDeleteOutletId === outlet.id && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-rose-200/80 bg-rose-50/70 -mx-1 px-2.5 py-2 rounded-lg text-xs">
                          <span className="font-semibold text-rose-800">
                            Hapus <strong>{outlet.name}</strong> beserta catatan kasnya?
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteOutletId(null)}
                              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-600 text-[11px] font-semibold hover:bg-slate-100 cursor-pointer"
                            >
                              Batal
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteOutlet(outlet.id);
                                setConfirmDeleteOutletId(null);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                            >
                              Ya, Hapus Toko
                            </button>
                          </div>
                        </div>
                      )}

                      {isEditingAddr && (
                        <form
                          onSubmit={(e) => handleSaveOutletAddress(e, outlet.id)}
                          className="flex items-center gap-2 pt-1.5 border-t border-slate-200/80"
                        >
                          <input
                            type="text"
                            required
                            value={editingOutletAddress}
                            onChange={(e) => setEditingOutletAddress(e.target.value)}
                            placeholder="Masukkan alamat lengkap toko *"
                            className="flex-1 h-8 px-2.5 rounded-lg bg-white border border-slate-200 text-xs text-[#0E234E]"
                          />
                          <button
                            type="submit"
                            className="px-3 h-8 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-bold cursor-pointer shrink-0"
                          >
                            Simpan
                          </button>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'datadiri' && (
            <>
            <form id="datadiri-form" onSubmit={handleSaveDataDiri} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Lengkap Pemilik *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-[#0E234E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    NIK Pemilik (Terverifikasi Unik)
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={nik || profile.nik}
                    className="w-full h-9 px-3 rounded-xl bg-slate-100 border border-slate-200 text-xs font-mono-num font-semibold text-slate-600 cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Usaha Utama *
                  </label>
                  <input
                    type="text"
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-[#0E234E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Pemilik *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    readOnly={isServerMode() && !isDemoMode}
                    title={isServerMode() && !isDemoMode ? 'Email akun belum bisa diganti dari aplikasi' : undefined}
                    className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-[#0E234E]"
                  />
                  {isServerMode() && !isDemoMode && (
                    <p className="mt-1 text-[11px] text-slate-500">
                      Email dipakai untuk masuk dan reset kata sandi, belum bisa diganti dari aplikasi.
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nomor Telepon *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-[#0E234E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kategori Bidang Usaha
                  </label>
                  <select
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-[#0E234E]"
                  >
                    {BUSINESS_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    <option value="Lainnya">Lainnya (Tulis Sendiri)</option>
                  </select>
                </div>
                {businessType === 'Lainnya' && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Tulis Bidang Usaha Lainnya *
                    </label>
                    <input
                      type="text"
                      required
                      value={customBusinessType}
                      onChange={(e) => setCustomBusinessType(e.target.value)}
                      placeholder="Contoh: Pertanian Organik, Laundry Kiloan, Fotokopi & ATK..."
                      className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-[#0E234E]"
                    />
                  </div>
                )}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kota / Domisili
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-[#0E234E]"
                  />
                </div>
                <p className="sm:col-span-2 text-[11px] text-slate-500 -mt-1">
                  Alamat toko tidak diubah di sini.{' '}
                  <button
                    type="button"
                    onClick={() => setActiveTab('toko')}
                    className="font-semibold text-[#1E40AF] hover:underline cursor-pointer"
                  >
                    Ubah alamat di tab Toko-Toko Saya
                  </button>
                  .
                </p>
              </div>
            </form>

            {!isDemoMode && onChangePassword && (
              <div className="mt-4 pt-4 border-t border-slate-200/80 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-[#1E40AF]" />
                    <span className="text-xs font-bold text-[#0E234E]">Keamanan &amp; Kata Sandi</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowPasswordSection((prev) => !prev);
                      setPasswordError(null);
                      setPasswordSuccess(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF] text-xs font-bold cursor-pointer"
                  >
                    {showPasswordSection ? 'Tutup' : 'Ubah Kata Sandi'}
                  </button>
                </div>

                {showPasswordSection && (
                  <form
                    onSubmit={handlePasswordSubmit}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2.5"
                  >
                    {passwordError && (
                      <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-[11px] font-semibold text-rose-700">
                        {passwordError}
                      </div>
                    )}
                    {passwordSuccess && (
                      <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-800">
                        {passwordSuccess}
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="password"
                        required={isServerMode()}
                        placeholder="Kata sandi saat ini"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs text-[#0E234E]"
                      />
                      <input
                        type="password"
                        required
                        minLength={6}
                        placeholder="Sandi baru (min. 6)"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs text-[#0E234E]"
                      />
                      <input
                        type="password"
                        required
                        minLength={6}
                        placeholder="Ulangi sandi baru"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        className="h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs text-[#0E234E]"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={passwordBusy}
                        className="px-3.5 py-1.5 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                      >
                        {passwordBusy ? 'Menyimpan...' : 'Simpan Sandi Baru'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {!isDemoMode && onDeleteAccount && (
              <div className="mt-4 pt-4 border-t border-slate-200/80 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-rose-600" />
                    <span className="text-xs font-bold text-rose-700">Hapus Akun &amp; Data Permanen</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDeleteSection((prev) => !prev);
                      setDeleteError(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
                  >
                    {showDeleteSection ? 'Batal' : 'Hapus Akun'}
                  </button>
                </div>

                {showDeleteSection && (
                  <form
                    onSubmit={handleDeleteAccountSubmit}
                    className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200 space-y-2.5"
                  >
                    <p className="text-[11px] text-rose-800 leading-relaxed">
                      Tindakan ini akan menghapus akun, seluruh toko/outlet, transaksi, buku kas, utang, dan piutang secara permanen dan tidak bisa dikembalikan.
                    </p>
                    {deleteError && (
                      <div className="p-2 rounded-lg bg-white border border-rose-300 text-[11px] font-semibold text-rose-700">
                        {deleteError}
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {isServerMode() && (
                        <input
                          type="password"
                          required
                          placeholder="Masukkan kata sandi akun *"
                          value={deletePassword}
                          onChange={(e) => setDeletePassword(e.target.value)}
                          className="h-9 px-3 rounded-lg bg-white border border-rose-200 text-xs text-[#0E234E]"
                        />
                      )}
                      <input
                        type="text"
                        required
                        placeholder="Ketik HAPUS untuk konfirmasi *"
                        value={deleteConfirmText}
                        onChange={(e) => setDeleteConfirmText(e.target.value)}
                        className="h-9 px-3 rounded-lg bg-white border border-rose-200 text-xs text-[#0E234E]"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={deleteBusy}
                        className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                      >
                        {deleteBusy ? 'Menghapus...' : 'Ya, Hapus Akun Permanen'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200/80 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/70 cursor-pointer"
            >
              Tutup
            </button>
            {activeTab === 'datadiri' && (
              <button
                type="submit"
                form="datadiri-form"
                className="px-4 py-2 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Simpan Data Diri</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
