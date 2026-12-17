import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  Phone,
  Play,
  Store,
  User,
  X,
} from 'lucide-react';
import { AnimatedBlueBackdrop } from './AnimatedBlueBackdrop';
import { BUSINESS_CATEGORIES } from '../data/mockData';
import { RegisteredAccount } from '../types';
import {
  apiLogin,
  apiPull,
  apiRegister,
  apiRegisterResend,
  apiRegisterVerify,
  apiResetConfirm,
  apiResetRequest,
  isServerMode,
  setToken,
} from '../utils/serverApi';

export function isValidIndonesianNik(raw: string): boolean {
  const nik = raw.replace(/\D/g, '');
  if (!/^\d{16}$/.test(nik)) return false;
  if (/^(\d)\1{15}$/.test(nik)) return false;
  if (
    nik === '0123456789012345' ||
    nik === '1234567890123456' ||
    nik === '9876543210987654'
  ) {
    return false;
  }
  const prov = Number(nik.slice(0, 2));
  const kab = Number(nik.slice(2, 4));
  const kec = Number(nik.slice(4, 6));
  let day = Number(nik.slice(6, 8));
  const mon = Number(nik.slice(8, 10));
  const seq = Number(nik.slice(12, 16));
  if (prov < 11 || prov > 96) return false;
  if (kab < 1 || kec < 1) return false;
  if (day > 40) day -= 40;
  if (day < 1 || day > 31) return false;
  if (mon < 1 || mon > 12) return false;
  if (seq < 1) return false;
  return true;
}

export interface AuthSuccessPayload {
  fullName: string;
  nik: string;
  businessName: string;
  businessAddress: string;
  businessType: string;
  email: string;
  phone: string;
  city?: string;
  password?: string;
  loginMethod?: 'email' | 'phone';
  serverState?: any;
  serverVersion?: number;
}

interface AuthModalProps {
  open: boolean;
  initialMode: 'login' | 'register';
  initialEmail?: string;
  initialNotice?: string | null;
  registeredNiks: string[];
  registeredAccounts?: RegisteredAccount[];
  onClose: () => void;
  onSuccess: (payload: AuthSuccessPayload, mode: 'login' | 'register') => void;
  onResetPassword?: (email: string, newPassword: string) => void;
  onEnterDemo?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialMode,
  initialEmail = '',
  initialNotice = null,
  registeredNiks,
  registeredAccounts = [],
  onClose,
  onSuccess,
  onResetPassword,
  onEnterDemo,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>(initialMode);
  const [loginMethod, setLoginMethod] = useState<'email' | 'phone'>('email');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formSuccess, setFormSuccess] = useState<string | null>(initialNotice);

  // Registration & profile fields
  const [fullName, setFullName] = useState('');
  const [nik, setNik] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
  const [businessCity, setBusinessCity] = useState('');
  const [businessType, setBusinessType] = useState('Makanan & Minuman');
  const [customBusinessType, setCustomBusinessType] = useState('');
  const [email, setEmail] = useState(initialEmail);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [acceptedPolicy, setAcceptedPolicy] = useState(false);

  // Registration email verification state
  const [registerStage, setRegisterStage] = useState<'form' | 'verify'>('form');
  const [registerVerifyCode, setRegisterVerifyCode] = useState('');
  const [demoRegisterCode, setDemoRegisterCode] = useState('');
  const [pendingRegisterPayload, setPendingRegisterPayload] = useState<AuthSuccessPayload | null>(null);

  // Reset password via email state
  const [resetStage, setResetStage] = useState<'request' | 'confirm'>('request');
  const [resetEmail, setResetEmail] = useState(initialEmail);
  const [sentResetCode, setSentResetCode] = useState('');
  const [resetCodeInput, setResetCodeInput] = useState('');
  const [newResetPassword, setNewResetPassword] = useState('');
  const [confirmResetPassword, setConfirmResetPassword] = useState('');
  const [showNewResetPassword, setShowNewResetPassword] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const openResetFlow = () => {
    setFormError(null);
    setFormSuccess(null);
    setResetStage('request');
    setResetEmail(email.trim());
    setResetCodeInput('');
    setNewResetPassword('');
    setConfirmResetPassword('');
    setMode('reset');
  };

  const handleRequestResetCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (isServerMode()) {
      const mail = resetEmail.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) {
        setFormError('Masukkan alamat email yang valid untuk mengirim kode reset kata sandi.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await apiResetRequest(mail);
        setFormSuccess(res.message);
        setResetStage('confirm');
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal mengirim kode.');
      }
      setSubmitting(false);
      return;
    }
    const normalizedEmail = resetEmail.trim().toLowerCase();
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setFormError('Masukkan alamat email yang valid untuk mengirim kode reset kata sandi.');
      return;
    }

    if (
      registeredAccounts.length > 0 &&
      !registeredAccounts.some((acc) => acc.email.trim().toLowerCase() === normalizedEmail)
    ) {
      setFormError(
        'Email tersebut belum terdaftar di Kredika. Periksa kembali email Anda atau daftar akun baru.'
      );
      return;
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    setSentResetCode(code);
    setResetStage('confirm');
  };

  const handleConfirmResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (isServerMode()) {
      if (newResetPassword.length < 6) {
        setFormError('Kata sandi baru minimal terdiri dari 6 karakter.');
        return;
      }
      if (newResetPassword !== confirmResetPassword) {
        setFormError('Konfirmasi kata sandi baru tidak cocok.');
        return;
      }
      setSubmitting(true);
      try {
        const mail = resetEmail.trim();
        await apiResetConfirm(mail, resetCodeInput.trim(), newResetPassword);
        setEmail(mail);
        setPassword('');
        setLoginMethod('email');
        setMode('login');
        setResetStage('request');
        setResetCodeInput('');
        setFormSuccess('Kata sandi berhasil diubah. Silakan masuk dengan kata sandi baru Anda.');
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Gagal mengubah kata sandi.');
      }
      setSubmitting(false);
      return;
    }

    if (resetCodeInput.trim() !== sentResetCode) {
      setFormError('Kode verifikasi email tidak sesuai. Silakan periksa kode 6 digit yang dikirim.');
      return;
    }
    if (newResetPassword.length < 6) {
      setFormError('Kata sandi baru minimal terdiri dari 6 karakter.');
      return;
    }
    if (newResetPassword !== confirmResetPassword) {
      setFormError('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }

    const normalizedEmail = resetEmail.trim();
    onResetPassword?.(normalizedEmail, newResetPassword);
    setEmail(normalizedEmail);
    setPassword('');
    setLoginMethod('email');
    setMode('login');
    setResetStage('request');
    setFormSuccess(
      `Kata sandi untuk ${normalizedEmail} berhasil direset via email. Silakan masuk menggunakan kata sandi baru Anda.`
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (mode === 'reset') {
      if (resetStage === 'request') {
        handleRequestResetCode(e);
      } else {
        handleConfirmResetPassword(e);
      }
      return;
    }

    if (mode === 'register') {
      if (registerStage === 'verify') {
        const cleanCode = registerVerifyCode.replace(/\D/g, '');
        if (cleanCode.length !== 6) {
          setFormError('Masukkan 6 digit kode verifikasi yang dikirim ke email Anda.');
          return;
        }
        if (isServerMode()) {
          setSubmitting(true);
          try {
            await apiRegisterVerify(email.trim(), cleanCode);
          } catch (err) {
            setFormError(err instanceof Error ? err.message : 'Verifikasi email gagal.');
            setSubmitting(false);
            return;
          }
          setSubmitting(false);
        } else if (cleanCode !== demoRegisterCode) {
          setFormError('Kode verifikasi tidak sesuai. Periksa kode 6 digit di kotak informasi.');
          return;
        }

        if (pendingRegisterPayload) {
          onSuccess(pendingRegisterPayload, 'register');
        }
        setRegisterStage('form');
        setRegisterVerifyCode('');
        setDemoRegisterCode('');
        setPendingRegisterPayload(null);
        return;
      }

      const cleanNik = nik.replace(/\D/g, '');
      if (cleanNik.length !== 16) {
        setFormError('NIK wajib diisi tepat 16 digit angka sesuai KTP pemilik usaha.');
        return;
      }
      if (!isValidIndonesianNik(cleanNik)) {
        setFormError(
          'Format NIK tidak valid. Pastikan 16 digit e-KTP benar (kode wilayah, tanggal lahir, dan nomor urut valid; bukan angka nol atau berulang).'
        );
        return;
      }
      if (registeredNiks.includes(cleanNik)) {
        setFormError(
          'NIK ini sudah terdaftar pada akun lain. Sistem tidak menerima pendaftaran atau login dengan NIK yang sama.'
        );
        return;
      }
      const cleanEmail = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setFormError('Masukkan alamat email yang valid.');
        return;
      }
      if (
        !isServerMode() &&
        registeredAccounts.some((acc) => acc.email.trim().toLowerCase() === cleanEmail)
      ) {
        setFormError('Email tersebut sudah terdaftar pada akun lain.');
        return;
      }
      if (phone.replace(/\D/g, '').length < 8) {
        setFormError('Nomor telepon wajib diisi minimal 8 digit.');
        return;
      }
      if (!businessAddress.trim()) {
        setFormError('Alamat lengkap toko wajib diisi sebelum mendaftar.');
        return;
      }
      const resolvedBusinessType =
        businessType === 'Lainnya' ? customBusinessType.trim() : businessType;
      if (!resolvedBusinessType) {
        setFormError('Silakan tulis nama bidang usaha Anda pada kolom Lainnya.');
        return;
      }
      if (password.length < 6) {
        setFormError('Kata sandi minimal 6 karakter.');
        return;
      }
      if (!acceptedPolicy) {
        setFormError('Centang persetujuan Kebijakan Privasi & Ketentuan Layanan sebelum mendaftar.');
        return;
      }

      // Kota: pakai isian user; jika kosong, ambil bagian terakhir alamat (setelah koma) bila ada.
      const addressParts = businessAddress.split(',').map((p) => p.trim()).filter(Boolean);
      const resolvedCity =
        businessCity.trim() || (addressParts.length >= 2 ? addressParts[addressParts.length - 1] : '');

      const draftPayload: AuthSuccessPayload = {
        fullName: fullName.trim() || 'Pemilik Usaha',
        nik: cleanNik,
        businessName: businessName.trim() || 'Usaha UMKM Saya',
        businessAddress: businessAddress.trim(),
        businessType: resolvedBusinessType,
        email: cleanEmail,
        phone: phone.trim(),
        city: resolvedCity,
        password: isServerMode() ? undefined : password,
      };

      if (isServerMode()) {
        setSubmitting(true);
        try {
          const res = await apiRegister({
            nik: cleanNik,
            email: cleanEmail,
            phone: phone.trim(),
            fullName: fullName.trim(),
            businessName: businessName.trim(),
            businessAddress: businessAddress.trim(),
            businessType: resolvedBusinessType,
            city: resolvedCity,
            password,
          });
          setPendingRegisterPayload(draftPayload);
          setRegisterVerifyCode('');
          setRegisterStage('verify');
          setFormSuccess(
            res.message ?? 'Kode verifikasi 6 digit telah dikirim ke email Anda. Periksa juga folder spam.'
          );
        } catch (err) {
          setFormError(err instanceof Error ? err.message : 'Pendaftaran gagal.');
        }
        setSubmitting(false);
        return;
      }

      const code = String(Math.floor(100000 + Math.random() * 900000));
      setDemoRegisterCode(code);
      setPendingRegisterPayload(draftPayload);
      setRegisterVerifyCode('');
      setRegisterStage('verify');
      setFormSuccess(`Kode verifikasi telah dibuat untuk ${cleanEmail}.`);
      return;
    }

    if (isServerMode()) {
      const identifier = loginMethod === 'email' ? email.trim() : phone.trim();
      if (!identifier || !password) {
        setFormError('Isi email/nomor HP dan kata sandi.');
        return;
      }
      setSubmitting(true);
      try {
        const { token, profile } = await apiLogin(identifier, password);
        setToken(token);
        const { state, version } = await apiPull();
        setSubmitting(false);
        onSuccess(
          {
            fullName: profile.fullName,
            nik: profile.nik,
            businessName: profile.businessName,
            businessAddress: profile.businessAddress,
            businessType: profile.businessType,
            email: profile.email,
            phone: profile.phone,
            city: profile.city ?? '',
            loginMethod,
            serverState: state,
            serverVersion: version,
          },
          'login'
        );
      } catch (err) {
        setToken(null);
        setSubmitting(false);
        setFormError(err instanceof Error ? err.message : 'Login gagal.');
      }
      return;
    }

    // Login mode validation against registeredAccounts if password was set
    const inputEmail = email.trim().toLowerCase();
    const inputPhoneDigits = phone.replace(/\D/g, '');
    const matchedAccount = registeredAccounts.find((acc) =>
      loginMethod === 'email'
        ? acc.email.trim().toLowerCase() === inputEmail
        : acc.phone.replace(/\D/g, '') === inputPhoneDigits && inputPhoneDigits.length > 0
    );

    if (matchedAccount?.password && matchedAccount.password !== password) {
      setFormError(
        'Kata sandi yang Anda masukkan salah. Gunakan "Reset via Email" jika lupa kata sandi.'
      );
      return;
    }

    onSuccess(
      {
        fullName: matchedAccount?.fullName || 'Asrini Farida',
        nik: matchedAccount?.nik || '3174011505920004',
        businessName: matchedAccount?.businessName || 'Usaha Makanan & Minuman Nusantara',
        businessAddress: matchedAccount?.businessAddress || '',
        businessType: matchedAccount?.businessType || 'Makanan & Minuman',
        email:
          loginMethod === 'email'
            ? email.trim() || matchedAccount?.email || 'name@gmail.com'
            : matchedAccount?.email || '',
        phone:
          loginMethod === 'phone'
            ? phone.trim() || matchedAccount?.phone || '0812-8890-4412'
            : matchedAccount?.phone || '',
        password,
        loginMethod,
      },
      'login'
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0E234E]/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg max-h-[92vh] bg-white rounded-2xl shadow-[0_24px_60px_-15px_rgba(14,35,78,0.42)] border-0 overflow-hidden flex flex-col"
      >
        <div className="relative overflow-hidden px-5 py-3.5 bg-[linear-gradient(135deg,#0E234E_0%,#153370_50%,#1E40AF_100%)] text-white flex items-center justify-between shrink-0">
          <AnimatedBlueBackdrop density="header" />
          <div className="relative z-10 flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-white shadow-xs flex items-center justify-center text-[#00A06F]">
              {mode === 'reset' ? (
                <KeyRound className="w-5 h-5 text-[#1E40AF]" strokeWidth={2.5} />
              ) : (
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  className="w-5 h-5"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="2 17 8.5 10.5 13.5 15.5 22 7" stroke="#00A06F" />
                  <path d="M 22 7 L 16 7" stroke="#3B82F6" />
                  <path d="M 22 7 L 22 13" stroke="#3B82F6" />
                </svg>
              )}
            </span>
            <div>
              <h3 className="text-sm sm:text-base font-bold">
                {mode === 'reset'
                  ? 'Reset Kata Sandi via Email'
                  : mode === 'login'
                    ? 'Masuk ke Akun Kredika'
                    : 'Pendaftaran Pemilik Usaha UMKM'}
              </h3>
              <p className="text-[11px] text-blue-100">
                {mode === 'reset'
                  ? 'Verifikasi email terdaftar untuk mengatur ulang kata sandi akun Anda'
                  : mode === 'login'
                    ? 'Pilih masuk dengan email atau nomor telepon usaha Anda'
                    : 'Lengkapi NIK unik (16 digit), identitas pemilik, alamat toko, dan kata sandi'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal autentikasi"
            className="relative z-10 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-3 overflow-y-auto flex-1">
          {mode !== 'reset' && !(mode === 'register' && registerStage === 'verify') && (
            <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setRegisterStage('form');
                  setFormError(null);
                }}
                className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white text-[#1E40AF] shadow-xs'
                    : 'text-slate-600 hover:text-[#0E234E]'
                }`}
              >
                Masuk Akun
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setRegisterStage('form');
                  setFormError(null);
                  setFormSuccess(null);
                }}
                className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white text-[#1E40AF] shadow-xs'
                    : 'text-slate-600 hover:text-[#0E234E]'
                }`}
              >
                Daftar Pemilik Usaha
              </button>
            </div>
          )}

          {onEnterDemo && mode !== 'reset' && !(mode === 'register' && registerStage === 'verify') && (
            <div className="p-2.5 rounded-xl bg-emerald-50/75 border border-emerald-200/80 flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] text-emerald-950 leading-snug">
                <strong>Ingin langsung coba fitur?</strong> Buka dashboard contoh 3+ bulan tanpa daftar NIK atau OTP email.
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEnterDemo();
                }}
                className="px-3 py-1.5 rounded-lg bg-[#00875A] hover:bg-[#006B47] text-white text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
              >
                <Play className="w-3 h-3" />
                <span>Coba Mode Demo</span>
              </button>
            </div>
          )}

          {formSuccess && (
            <div
              role="status"
              className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-800 font-medium"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#00875A]" />
              <span>{formSuccess}</span>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-700 font-medium"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{formError}</span>
            </div>
          )}

          {mode === 'reset' ? (
            <div className="space-y-3">
              {resetStage === 'request' ? (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Email Akun Terdaftar *
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={resetEmail}
                        onChange={(e) => {
                          setResetEmail(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        placeholder="Masukkan email usaha terdaftar (mis. name@gmail.com)"
                        className="w-full h-9 pl-9 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0E234E] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1E40AF]/25"
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                      Sistem akan mengirimkan kode verifikasi 6 digit ke alamat email terdaftar untuk mengatur ulang kata sandi Anda.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="p-3 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-1 text-xs">
                    <div className="font-bold text-[#0E234E] flex items-center justify-between gap-2">
                      <span>Kode Verifikasi Terkirim ke Email</span>
                      {!isServerMode() && (
                        <span className="px-2 py-0.5 rounded-md bg-white border border-[#BFDBFE] font-mono-num text-[#1E40AF] font-extrabold">
                          {sentResetCode}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600">
                      {isServerMode() ? (
                        <>Buka email <strong className="text-[#0E234E]">{resetEmail}</strong>, salin kode 6 digit (berlaku 15 menit), lalu masukkan di bawah. Periksa folder spam jika belum masuk.</>
                      ) : (
                        <>
                          Salin kode 6 digit di atas untuk memverifikasi reset kata sandi email{' '}
                          <strong className="text-[#0E234E]">{resetEmail}</strong>.
                        </>
                      )}
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Kode Verifikasi Email (6 Digit) *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={6}
                      value={resetCodeInput}
                      onChange={(e) => {
                        setResetCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                        if (formError) setFormError(null);
                      }}
                      placeholder="Masukkan 6 digit kode verifikasi"
                      className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono-num font-bold text-[#0E234E] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1E40AF]/25"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Kata Sandi Baru *
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type={showNewResetPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={newResetPassword}
                        onChange={(e) => {
                          setNewResetPassword(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        placeholder="Minimal 6 karakter"
                        className="w-full h-9 pl-9 pr-9 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0E234E] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1E40AF]/25"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewResetPassword((prev) => !prev)}
                        aria-label={showNewResetPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0E234E] cursor-pointer"
                      >
                        {showNewResetPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Konfirmasi Kata Sandi Baru *
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type={showNewResetPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={confirmResetPassword}
                        onChange={(e) => {
                          setConfirmResetPassword(e.target.value);
                          if (formError) setFormError(null);
                        }}
                        placeholder="Ulangi kata sandi baru"
                        className="w-full h-9 pl-9 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0E234E] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1E40AF]/25"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : mode === 'register' && registerStage === 'verify' ? (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-1 text-xs">
                <div className="font-bold text-[#0E234E] flex items-center justify-between gap-2">
                  <span>Verifikasi Email Pendaftaran</span>
                  {!isServerMode() && demoRegisterCode && (
                    <span className="px-2 py-0.5 rounded-md bg-white border border-[#BFDBFE] font-mono-num text-[#1E40AF] font-extrabold">
                      {demoRegisterCode}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  {isServerMode() ? (
                    <>
                      Masukkan kode 6 digit yang dikirim ke <strong className="text-[#0E234E]">{email.trim()}</strong> (berlaku 15 menit). Periksa juga folder spam jika belum masuk.
                    </>
                  ) : (
                    <>
                      Salin kode 6 digit di atas untuk menyelesaikan verifikasi email <strong className="text-[#0E234E]">{email.trim()}</strong>.
                    </>
                  )}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kode Verifikasi Email (6 Digit) *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={6}
                  value={registerVerifyCode}
                  onChange={(e) => {
                    setRegisterVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                    if (formError) setFormError(null);
                  }}
                  placeholder="Masukkan 6 digit kode verifikasi"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono-num font-bold tracking-widest text-[#0E234E] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1E40AF]/25"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    setRegisterStage('form');
                    setFormError(null);
                    setFormSuccess(null);
                  }}
                  className="font-semibold text-slate-600 hover:text-[#0E234E] inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Ubah Data Pendaftaran</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={async () => {
                    setFormError(null);
                    if (!isServerMode()) {
                      const nextCode = String(Math.floor(100000 + Math.random() * 900000));
                      setDemoRegisterCode(nextCode);
                      setFormSuccess('Kode verifikasi baru telah dibuat.');
                      return;
                    }
                    setSubmitting(true);
                    try {
                      const res = await apiRegisterResend(email.trim());
                      setFormSuccess(res.message);
                    } catch (err) {
                      setFormError(err instanceof Error ? err.message : 'Gagal mengirim ulang kode.');
                    }
                    setSubmitting(false);
                  }}
                  className="font-bold text-[#1E40AF] hover:underline disabled:opacity-50 cursor-pointer"
                >
                  Kirim Ulang Kode
                </button>
              </div>
            </div>
          ) : mode === 'register' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Lengkap Pemilik *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Contoh: Siti Rahmawati"
                      className="w-full h-9 pl-9 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0E234E] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1E40AF]/25"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    NIK Pemilik (16 Digit KTP) *
                  </label>
                  <div className="relative">
                    <CreditCard className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={16}
                      value={nik}
                      onChange={(e) => {
                        setNik(e.target.value.replace(/\D/g, '').slice(0, 16));
                        if (formError) setFormError(null);
                      }}
                      placeholder="3174xxxxxxxxxxxx"
                      className="w-full h-9 pl-9 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono-num text-[#0E234E] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1E40AF]/25"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Toko / Usaha Awal *
                  </label>
                  <div className="relative">
                    <Store className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="Contoh: Toko Berkah Jaya"
                      className="w-full h-9 pl-9 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0E234E] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1E40AF]/25"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bidang / Kategori Usaha
                  </label>
                  <select
                    value={businessType}
                    onChange={(e) => {
                      setBusinessType(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0E234E] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1E40AF]/25"
                  >
                    {BUSINESS_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    <option value="Lainnya">Lainnya (Tulis Sendiri)</option>
                  </select>
                </div>
              </div>

              {businessType === 'Lainnya' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tulis Bidang Usaha Lainnya *
                  </label>
                  <input
                    type="text"
                    required
                    value={customBusinessType}
                    onChange={(e) => {
                      setCustomBusinessType(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="Contoh: Pertanian Organik, Laundry Kiloan, Fotokopi & ATK..."
                    className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0E234E] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1E40AF]/25"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Lokasi / Alamat Lengkap Toko *
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={businessAddress}
                    onChange={(e) => {
                      setBusinessAddress(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="Alamat lengkap: jalan, nomor, kelurahan, kota"
                    className="w-full h-9 pl-9 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0E234E] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1E40AF]/25"
                  />
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Wajib diisi. Jika berjualan dari rumah, masukkan alamat rumah atau tempat usaha Anda.
                </p>
                <label className="block text-xs font-semibold text-slate-700 mb-1 mt-2">
                  Kota / Kabupaten (opsional)
                </label>
                <input
                  type="text"
                  value={businessCity}
                  onChange={(e) => setBusinessCity(e.target.value)}
                  placeholder="Contoh: Bandung. Kosongkan untuk diambil dari akhir alamat"
                  className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0E234E] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1E40AF]/25"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Dipakai pada kota di surat laporan keuangan. Bisa diubah nanti di Profil.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Pemilik *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@gmail.com"
                      className="w-full h-9 pl-9 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0E234E] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1E40AF]/25"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nomor Telepon *
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0812-3456-7890"
                      className="w-full h-9 pl-9 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0E234E] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1E40AF]/25"
                    />
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Pilih Metode Masuk
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setLoginMethod('email')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      loginMethod === 'email'
                        ? 'bg-[#EFF6FF] border-[#1E40AF] text-[#1E40AF]'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Gunakan Email</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLoginMethod('phone')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      loginMethod === 'phone'
                        ? 'bg-[#EFF6FF] border-[#1E40AF] text-[#1E40AF]'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Gunakan No. Telepon</span>
                  </button>
                </div>
              </div>

              {loginMethod === 'email' ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Terdaftar *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="name@gmail.com"
                      className="w-full h-9 pl-9 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0E234E] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1E40AF]/25"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nomor Telepon Terdaftar *
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="0812-8890-4412"
                      className="w-full h-9 pl-9 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0E234E] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1E40AF]/25"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {mode !== 'reset' && !(mode === 'register' && registerStage === 'verify') && (
            <>
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Kata Sandi (Password) *
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={openResetFlow}
                      className="text-[11px] font-bold text-[#1E40AF] hover:underline cursor-pointer"
                    >
                      Lupa sandi? Reset via Email
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="Minimal 6 karakter"
                    className="w-full h-9 pl-9 pr-9 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0E234E] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1E40AF]/25"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0E234E] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center gap-2 text-[11px] text-slate-700">
                <CheckCircle2 className="w-4 h-4 text-[#1E40AF] shrink-0" />
                <span>
                  {mode === 'register'
                    ? 'Setelah verifikasi email berhasil, Anda akan diarahkan ke menu login.'
                    : 'Data pembukuan & toko Anda tersimpan di akun Anda dan di perangkat ini.'}
                </span>
              </div>

              {mode === 'register' && (
                <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={acceptedPolicy}
                    onChange={(e) => {
                      setAcceptedPolicy(e.target.checked);
                      if (formError) setFormError(null);
                    }}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1E40AF] focus:ring-[#1E40AF] shrink-0 cursor-pointer"
                  />
                  <span className="leading-relaxed">
                    Saya menyetujui <strong>Kebijakan Privasi &amp; Ketentuan Layanan</strong> Kredika untuk memproses NIK, profil usaha, dan catatan pembukuan saya di akun dan perangkat (tidak dijual ke pihak ketiga; akun dapat dihapus kapan saja melalui menu Profil).
                  </span>
                </label>
              )}
            </>
          )}
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2 shrink-0">
          {mode === 'reset' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setFormError(null);
                  setResetStage('request');
                }}
                className="px-3 py-2 rounded-lg text-xs font-semibold text-[#1E40AF] hover:bg-[#EFF6FF] inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali ke Login</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/60 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#1E3A8A] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>
                    {submitting ? 'Memproses...' : resetStage === 'request' ? 'Kirim Kode ke Email' : 'Simpan Kata Sandi Baru'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          ) : (
            <div className="flex items-center justify-end gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/60 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#1E3A8A] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>
                  {submitting
                    ? 'Memproses...'
                    : mode === 'login'
                      ? 'Masuk ke Beranda'
                      : registerStage === 'verify'
                        ? 'Verifikasi & Buat Akun'
                        : 'Kirim Kode Verifikasi'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </form>
    </div>
  );
};
