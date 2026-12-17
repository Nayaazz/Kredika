import React from 'react';
import {
  ArrowRight,
  Calculator,
  ClipboardCheck,
  Clock,
  Landmark,
  Lock,
  Play,
  Receipt,
  Rocket,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import { BlueFrameParticles } from '../components/BlueFrameParticles';
import { FaqSection } from '../components/FaqSection';

interface LandingViewProps {
  onOpenAuth: (mode: 'login' | 'register') => void;
  onEnterDemo?: () => void;
  onOpenSimulator: (tab: 'kur' | 'hpp') => void;
  onShowToast: (message: string) => void;
}

export const LandingView: React.FC<LandingViewProps> = ({
  onOpenAuth,
  onEnterDemo,
  onOpenSimulator,
  onShowToast,
}) => {
  return (
    <div className="w-full">
      {/* 1. Hero Section (#hero - Beranda) */}
      <section id="hero" className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-1.5 sm:pt-2 pb-4 lg:pt-3 lg:pb-5 scroll-mt-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 lg:gap-6 items-start">
          <div className="lg:col-span-7 flex flex-col justify-center space-y-3 sm:space-y-4">
            <div className="space-y-1.5 sm:space-y-2">
              <p className="inline-flex w-fit max-w-full px-2.5 py-1 rounded-full bg-emerald-100 text-[11px] sm:text-xs font-bold text-emerald-700 tracking-wide">
                Platform Pembukuan dan Kelayakan Modal untuk UMKM Indonesia
              </p>
              <h1
                className="text-2xl sm:text-4xl lg:text-[42px] lg:leading-[48px] font-extrabold text-[#0E234E] tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Ketahui Peluang Pinjaman Modal Usaha Anda{' '}
                <span className="text-[#1E40AF]">Sebelum Mengajukan ke Bank</span>
              </h1>
              <p className="text-xs sm:text-base text-slate-600 max-w-2xl leading-relaxed">
                Catat omzet harian atau bulanan dengan fleksibel, pantau kesehatan laba bersih usaha, dan dapatkan simulasi plafon serta cicilan pinjaman modal secara instan dan akurat. Cocok untuk usaha mikro baru maupun yang sudah berkembang.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-[#0E234E] hover:bg-[#1E40AF] text-white text-sm font-bold transition-colors cursor-pointer"
              >
                <Calculator className="w-4 h-4" />
                <span>Mulai Hitung Gratis</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              {onEnterDemo && (
                <button
                  type="button"
                  onClick={onEnterDemo}
                  className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-white hover:bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE] text-sm font-bold transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  <span>Coba Mode Demo</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 items-start">
              <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white/95 border border-slate-200/80">
                <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] flex items-center justify-center text-[#1E40AF] shrink-0">
                  <Lock className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#0E234E] truncate">
                    Data Aman &amp; Rahasia
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    Dilindungi akun &amp; kata sandi Anda
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white/95 border border-slate-200/80">
                <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] flex items-center justify-center text-[#1E40AF] shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#0E234E] truncate">
                    Rekomendasi Terbaik
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    Tanpa syarat berbelit
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white/95 border border-slate-200/80">
                <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] flex items-center justify-center text-[#1E40AF] shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#0E234E] truncate">
                    Formula Bank &amp; KUR
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    Berdasar DSCR riil
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Preview Card */}
          <div className="lg:col-span-5 bg-white/95 rounded-2xl p-4 border border-slate-200/80 shadow-sm flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
              <div>
                <div className="text-sm font-bold text-[#0E234E] flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-[#1E40AF]" />
                  <span>Dinamika Pertumbuhan Usaha</span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Contoh tampilan: akselerasi performa kas &amp; proyeksi kesiapan modal
                </p>
              </div>
              <span className="text-xs font-bold text-[#1E40AF] tabular-nums">
                Contoh: +34,8%
              </span>
            </div>

            <div className="bg-[#F8FAFC] rounded-xl p-2.5 border border-slate-200/70">
              <svg className="w-full h-40 overflow-visible" viewBox="0 0 500 140" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="landGradBlue" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#1E40AF" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#1E40AF" stopOpacity="0" />
                  </linearGradient>
                  <linearGradient id="landGradEmerald" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#10B981" stopOpacity="0.20" />
                    <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <line x1="0" x2="500" y1="30" y2="30" stroke="#DCE5F2" strokeDasharray="4 4" />
                <line x1="0" x2="500" y1="65" y2="65" stroke="#DCE5F2" strokeDasharray="4 4" />
                <line x1="0" x2="500" y1="100" y2="100" stroke="#DCE5F2" strokeDasharray="4 4" />
                <path
                  d="M 0 110 C 80 100, 130 115, 200 85 C 270 55, 340 78, 420 38 C 460 20, 480 22, 500 12 L 500 140 L 0 140 Z"
                  fill="url(#landGradBlue)"
                />
                <path
                  d="M 0 120 C 90 118, 150 90, 230 92 C 310 96, 360 60, 430 48 C 470 42, 485 32, 500 25 L 500 140 L 0 140 Z"
                  fill="url(#landGradEmerald)"
                />
                <path
                  d="M 0 120 C 90 118, 150 90, 230 92 C 310 96, 360 60, 430 48 C 470 42, 485 32, 500 25"
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <path
                  d="M 0 110 C 80 100, 130 115, 200 85 C 270 55, 340 78, 420 38 C 460 20, 480 22, 500 12"
                  fill="none"
                  stroke="#1E40AF"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <circle cx="200" cy="85" r="3.5" fill="#fff" stroke="#1E40AF" strokeWidth="2" />
                <circle cx="430" cy="48" r="4" fill="#fff" stroke="#10B981" strokeWidth="2.5" />
                <circle cx="500" cy="12" r="5" fill="#1E40AF" stroke="#fff" strokeWidth="2" />
              </svg>
              <div className="flex justify-between text-[10px] font-semibold text-slate-500 pt-1">
                <span>Awal Periode</span>
                <span>Konsolidasi</span>
                <span>Lonjakan</span>
                <span className="text-[#1E40AF] font-bold">Skala Optimal</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-2.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE]">
                <span className="text-[11px] text-slate-600 block">Kesiapan Modal (contoh)</span>
                <span className="text-sm font-bold text-[#1E40AF]">Grade Optimal</span>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-100">
                <span className="text-[11px] text-slate-600 block">Status Likuiditas</span>
                <span className="text-sm font-bold text-[#00875A]">Sangat Sehat</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="w-full py-2.5 px-4 rounded-xl bg-[#0E234E] hover:bg-[#1E40AF] text-white text-sm font-semibold flex items-center justify-between transition-colors cursor-pointer"
            >
              <span>Buka Peluang Bisnis Anda Sekarang</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 2. Why Kredika Section (#fitur - Fitur) */}
      <section id="fitur" className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 space-y-3.5 sm:space-y-4 scroll-mt-20">
        <div className="max-w-3xl space-y-1 sm:space-y-1.5">
          <span className="text-[11px] sm:text-xs font-bold text-[#1E40AF] uppercase tracking-wider block">
            Kenapa Memilih Kredika
          </span>
          <h2 className="text-xl sm:text-3xl font-extrabold text-[#0E234E] tracking-tight">
            Dirancang Khusus Mengikuti Realitas Pelaku UMKM
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Menjawab kebutuhan pelaku usaha yang ingin laporan rapi dan terstruktur tanpa kerumitan akuntansi korporat.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
          <div className="h-full bg-white/90 backdrop-blur-xs rounded-2xl p-4 border border-slate-200/80 flex flex-col justify-between gap-3.5 hover:bg-[#1D4ED8]/22 hover:border-transparent hover:shadow-lg hover:shadow-blue-900/15 focus:outline-none transition-all duration-200">
            <div className="space-y-1.5">
              <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#1E40AF] flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              <h3 className="text-base sm:text-lg font-bold text-[#0E234E]">Dukungan Usaha Baru &amp; Lama</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Baru berjalan 2 bulan atau sudah bertahun-tahun? Dashboard memantau progres 90 hari agar usaha Anda siap memenuhi standar pembiayaan mikro perbankan.
              </p>
            </div>
            <div className="space-y-1.5">
              <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200/70 space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-[#0E234E]">Contoh Progres Kelayakan Usaha</span>
                  <span className="text-[#1E40AF] tabular-nums">60 / 90 Hari</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div className="h-full bg-[#1E40AF] rounded-full" style={{ width: '66%' }} />
                </div>
              </div>
              <div className="p-2 rounded-lg bg-[#F8FAFC] border border-slate-200/70 text-xs font-medium text-[#0E234E]">
                1. Pantau Progres 90 Hari untuk Usaha Baru
              </div>
              <div className="p-2 rounded-lg bg-[#F8FAFC] border border-slate-200/70 text-xs font-medium text-[#0E234E]">
                2. Rekap Kas Jadi Laporan untuk Usaha Lama
              </div>
            </div>
          </div>

          <div className="h-full bg-white/90 backdrop-blur-xs rounded-2xl p-4 border border-slate-200/80 flex flex-col justify-between gap-3.5 hover:bg-[#1D4ED8]/22 hover:border-transparent hover:shadow-lg hover:shadow-blue-900/15 focus:outline-none transition-all duration-200">
            <div className="space-y-1.5">
              <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#1E40AF] flex items-center justify-center">
                <Calculator className="w-5 h-5" />
              </div>
              <h3 className="text-base sm:text-lg font-bold text-[#0E234E]">Hitung HPP &amp; Margin Praktis</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Catat belanja bahan baku di buku kas, lalu hitung HPP, laba kotor, dan margin setiap produk lewat satu kalkulator yang mudah.
              </p>
            </div>
            <div className="space-y-1.5 text-xs font-medium text-[#0E234E]">
              <div className="p-2 rounded-lg bg-[#F8FAFC] border border-slate-200/70">
                1. Catat Belanja Bahan Baku &amp; Stok
              </div>
              <div className="p-2 rounded-lg bg-[#F8FAFC] border border-slate-200/70">
                2. Kalkulator HPP per Produk (bahan, kemasan, biaya lain)
              </div>
              <div className="p-2 rounded-lg bg-[#F8FAFC] border border-slate-200/70">
                3. Cek Margin Laba, Standar Sehat ≥ 40%
              </div>
            </div>
          </div>

          <div className="h-full bg-white/90 backdrop-blur-xs rounded-2xl p-4 border border-slate-200/80 flex flex-col justify-between gap-3.5 hover:bg-[#1D4ED8]/22 hover:border-transparent hover:shadow-lg hover:shadow-blue-900/15 focus:outline-none transition-all duration-200">
            <div className="space-y-1.5">
              <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#1E40AF] flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-base sm:text-lg font-bold text-[#0E234E]">Privasi &amp; Mode Offline Aman</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Data omzet, pengeluaran, utang, dan piutang tersimpan di perangkat agar cepat dibuka dan tetap bisa dicatat tanpa internet, lalu otomatis tersalin ke akun Anda saat online.
              </p>
            </div>
            <div className="space-y-1.5 text-xs font-medium text-[#0E234E]">
              <div className="p-2 rounded-lg bg-[#F8FAFC] border border-slate-200/70 flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 text-[#1E40AF] shrink-0" />
                <span>Cadangan Otomatis ke Akun Anda</span>
              </div>
              <div className="p-2 rounded-lg bg-[#F8FAFC] border border-slate-200/70">
                1. Bisa Input Transaksi Meski Tanpa Internet
              </div>
              <div className="p-2 rounded-lg bg-[#F8FAFC] border border-slate-200/70">
                2. Data Aman &amp; Dapat Direset Kapan Saja
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. 4 Langkah Cepat Hitung Kelayakan Usaha (#cara-kerja) */}
      <section id="cara-kerja" className="w-full bg-[#EFF6FF]/75 backdrop-blur-xs py-4 sm:py-5 border-y border-[#DBEAFE] scroll-mt-20">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 space-y-3.5 sm:space-y-4">
          <div className="text-center max-w-2xl mx-auto space-y-1">
            <span className="text-[11px] sm:text-xs font-bold text-[#1E40AF] uppercase tracking-wider">
              4 Langkah Cepat Hitung
            </span>
            <h2 className="text-xl sm:text-3xl font-extrabold text-[#0E234E] tracking-tight">
              4 Langkah Cepat Kelola Kesehatan Kas Usaha
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Cukup ikuti empat frame perhitungan praktis berikut untuk menjaga pembukuan usaha tetap rapi dan siap bank.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
            {[
              {
                num: '01',
                title: 'Hitung Omzet & Kas Masuk',
                desc: 'Catat pemasukan harian atau rekap bulanan dari semua cabang outlet tanpa rumus akuntansi rumit.',
                icon: Receipt,
              },
              {
                num: '02',
                title: 'Hitung HPP & Margin Laba',
                desc: 'Kalkulasi HPP per produk agar margin kotor tetap terjaga.',
                icon: Calculator,
              },
              {
                num: '03',
                title: 'Pantau Utang & Piutang',
                desc: 'Evaluasi kewajiban supplier dan tagihan pelanggan agar perputaran kas usaha selalu terkendali.',
                icon: ClipboardCheck,
              },
              {
                num: '04',
                title: 'Rekap Laporan Keuangan',
                desc: 'Susun laporan kas dan kelayakan usaha otomatis dalam format surat resmi siap cetak PDF.',
                icon: Landmark,
              },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="h-full bg-white/90 backdrop-blur-xs rounded-2xl p-4 sm:p-5 border border-slate-200/80 flex flex-col justify-start gap-2.5"
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#1E40AF] flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-base font-extrabold text-slate-300 tabular-nums">
                      {step.num}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-[#0E234E]">{step.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{step.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. CTA Banner */}
      <section id="persiapan-bank" className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-4 pb-2 scroll-mt-20">
        <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-[linear-gradient(135deg,#0E234E_0%,#153370_50%,#1E40AF_100%)] border border-blue-400/25 p-5 sm:p-8 text-white text-center space-y-2.5 sm:space-y-3 shadow-md">
          <BlueFrameParticles density="card" />
          <p className="relative z-10 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#93C5FD]">
            Gratis Tanpa Kartu Kredit
          </p>
          <h2 className="relative z-10 text-xl sm:text-3xl font-extrabold tracking-tight max-w-2xl mx-auto">
            Siapkan Usaha Anda agar Siap Diajukan ke Bank
          </h2>
          <p className="relative z-10 text-xs sm:text-sm text-blue-100 max-w-xl mx-auto">
            Ambil langkah terukur hari ini. Ketahui kesehatan kas dan peluang plafon pinjaman Anda sebelum melangkah ke kantor cabang bank.
          </p>
          <div className="relative z-10 flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white text-[#0E234E] font-bold text-xs sm:text-sm hover:bg-blue-50 transition-colors cursor-pointer"
            >
              <Rocket className="w-4 h-4 text-[#1E40AF]" />
              <span>Daftar &amp; Mulai Sekarang</span>
            </button>
            {onEnterDemo && (
              <button
                type="button"
                onClick={onEnterDemo}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/30 font-bold text-xs sm:text-sm transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Coba Mode Demo</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 5. FAQ Section (#faq - FAQ) */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-3 pb-2">
        <FaqSection
          id="faq"
          onOpenSimulator={onOpenSimulator}
          showKurAction={false}
          showKurSummary={false}
          onSecondaryContact={() =>
            onShowToast('Layanan pendampingan UMKM Kredika tersedia melalui email layanankredika@gmail.com.')
          }
        />
      </div>
    </div>
  );
};
