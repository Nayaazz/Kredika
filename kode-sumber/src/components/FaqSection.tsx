import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Landmark,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { BlueFrameParticles } from './BlueFrameParticles';

interface FaqItem {
  q: string;
  a: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    q: 'Berapa lama proses verifikasi dokumen KUR di bank?',
    a: 'Audit kelayakan awal di Kredika berjalan instan secara real-time. Setelah berkas lengkap (KTP, NIB/SKU, dan laporan kas 3 bulan), Anda bisa langsung mengajukannya ke bank penyalur KUR pilihan Anda. Lama survei hingga persetujuan ditentukan oleh masing-masing bank, umumnya beberapa hari kerja.',
  },
  {
    q: 'Bagaimana cara menaikkan Skor Kelayakan KUR dengan cepat?',
    a: 'Mencatat omzet dan pengeluaran secara rutin, menjaga margin kotor HPP di atas 40%, melunasi tagihan supplier tepat waktu, serta melengkapi dokumen legalitas NIB dan NPWP usaha.',
  },
  {
    q: 'Apakah usaha mikro yang baru berjalan 2–3 bulan tetap bisa menghitung kelayakan?',
    a: 'Bisa. Anda tetap dapat memantau laba bersih harian, menghitung HPP produk, serta melihat indikator progres kesiapan menuju standar minimal 90 hari pencatatan yang disarankan perbankan.',
  },
  {
    q: 'Bagaimana rumus perhitungan cicilan dan DSCR yang dipakai Kredika?',
    a: 'Kredika mengacu pada Permenko Perekonomian No. 1 Tahun 2026: bunga 3% efektif/tahun untuk KUR Super Mikro (maksimal Rp 10 juta), 6% untuk pinjaman pertama & sektor produksi, serta berjenjang 6%–7% (KUR Mikro maks. 2 akad) hingga 8%–9% (KUR Kecil > Rp 100 juta) untuk pinjaman berulang sektor perdagangan non-ekspor. DSCR dihitung dengan membandingkan laba bersih bulanan terhadap total cicilan baru plus cicilan utang berjalan (minimal 1,5x), serta plafon dibatasi maksimal 3× rata-rata omzet bulanan.',
  },
  {
    q: 'Bagaimana cara memperbarui data utang dan piutang usaha?',
    a: 'Dari Beranda, buka Mulai Isi Transaksi Baru pada Aksi Pintas Cepat, lalu klik tombol Perbarui pada kartu Utang atau Piutang untuk mencatat pelunasan maupun kewajiban dan tagihan baru.',
  },
  {
    q: 'Apakah data omzet, utang, dan piutang usaha saya aman di Kredika?',
    a: 'Catatan keuangan Anda disimpan di perangkat agar cepat dibuka dan bisa dicatat tanpa internet, lalu otomatis disalin ke akun Anda di server Kredika saat online sehingga bisa dibuka dari perangkat lain. Akses dilindungi email/nomor HP dan kata sandi Anda, dan data tidak diperjualbelikan atau dibagikan ke pihak ketiga.',
  },
];

interface FaqSectionProps {
  id?: string;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
  onOpenSimulator: (tab: 'kur' | 'hpp') => void;
  showKurAction?: boolean;
  showKurSummary?: boolean;
  onSecondaryContact?: () => void;
}

export const FaqSection: React.FC<FaqSectionProps> = ({
  id = 'section-bantuan',
  primaryActionLabel,
  onPrimaryAction,
  onOpenSimulator,
  showKurAction = true,
  showKurSummary = true,
  onSecondaryContact,
}) => {
  const [centerIndex, setCenterIndex] = useState<number>(0);

  const total = FAQ_ITEMS.length;

  const getRelativeOffset = (idx: number): number => {
    let diff = idx - centerIndex;
    if (diff > total / 2) diff -= total;
    if (diff < -total / 2) diff += total;
    return diff;
  };

  const shiftCarousel = (direction: 'next' | 'prev') => {
    setCenterIndex((prev) =>
      direction === 'next' ? (prev + 1) % total : (prev - 1 + total) % total
    );
  };

  return (
    <section
      id={id}
      className="bg-white/95 backdrop-blur-xs p-4 sm:p-5 rounded-2xl border border-slate-200/80 space-y-4 scroll-mt-20"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div>
          <span className="text-xs font-bold text-[#1E40AF] uppercase tracking-wider">
            Pusat Bantuan &amp; FAQ
          </span>
          <h2 className="text-xl sm:text-2xl font-bold text-[#0E234E] mt-0.5">
            Pertanyaan Umum Seputar Kredika &amp; KUR
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Klik kartu di samping atau tombol panah untuk menggeser lembar pertanyaan ke tengah
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => shiftCarousel('prev')}
              aria-label="Pertanyaan sebelumnya"
              className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0E234E] flex items-center justify-center transition-colors cursor-pointer focus:outline-none"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => shiftCarousel('next')}
              aria-label="Pertanyaan berikutnya"
              className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0E234E] flex items-center justify-center transition-colors cursor-pointer focus:outline-none"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          {primaryActionLabel && onPrimaryAction && (
            <button
              type="button"
              onClick={onPrimaryAction}
              className="px-4 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors focus:outline-none"
            >
              <span>{primaryActionLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Overlapping Paper-Sheet FAQ Stage (Borderless, Calm Paper-to-Paper Glide) */}
      <div className="relative w-full max-w-5xl mx-auto h-[260px] sm:h-[280px] overflow-hidden select-none">
        {FAQ_ITEMS.map((item, idx) => {
          const offset = getRelativeOffset(idx);
          const isCenter = offset === 0;
          const isLeft = offset === -1;
          const isRight = offset === 1;
          const isVisible = isCenter || isLeft || isRight;

          let transformValue = 'translate3d(0%, 0px, 0) scale(1) rotate(0deg)';
          let zIndexValue = 30;
          let opacityClass = 'opacity-100 pointer-events-auto';

          if (isLeft) {
            transformValue = 'translate3d(-66%, 8px, 0) scale(0.86) rotate(-1.75deg)';
            zIndexValue = 20;
            opacityClass = 'opacity-0 md:opacity-100 pointer-events-none md:pointer-events-auto';
          } else if (isRight) {
            transformValue = 'translate3d(66%, 8px, 0) scale(0.86) rotate(1.75deg)';
            zIndexValue = 20;
            opacityClass = 'opacity-0 md:opacity-100 pointer-events-none md:pointer-events-auto';
          } else if (!isCenter) {
            transformValue =
              offset < 0
                ? 'translate3d(-102%, 14px, 0) scale(0.76) rotate(-3deg)'
                : 'translate3d(102%, 14px, 0) scale(0.76) rotate(3deg)';
            zIndexValue = 10;
            opacityClass = 'opacity-0 pointer-events-none';
          }

          return (
            <div
              key={item.q}
              style={{ zIndex: zIndexValue }}
              className="absolute inset-0 flex items-center justify-center pointer-events-none"
            >
              <div
                role={isCenter ? undefined : 'button'}
                tabIndex={isVisible && !isCenter ? 0 : -1}
                onClick={() => {
                  if (!isCenter && isVisible) {
                    setCenterIndex(idx);
                  }
                }}
                onKeyDown={(e) => {
                  if (!isCenter && isVisible && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    setCenterIndex(idx);
                  }
                }}
                style={{
                  transform: transformValue,
                  transition:
                    'transform 780ms cubic-bezier(0.22, 1, 0.36, 1), opacity 640ms ease-out, background-color 640ms ease-out, box-shadow 640ms ease-out',
                }}
                className={`w-[92%] sm:w-[430px] md:w-[465px] rounded-2xl border-0 overflow-hidden text-center flex flex-col items-center justify-center focus:outline-none motion-reduce:transition-none ${opacityClass} ${
                  isCenter
                    ? 'min-h-[215px] sm:min-h-[230px] p-5 sm:p-6 bg-[#DCEAFE] shadow-[0_16px_36px_-12px_rgba(14,35,78,0.24)] cursor-default'
                    : 'min-h-[180px] sm:min-h-[195px] p-4 sm:p-5 bg-[#F1F5F9] shadow-[0_8px_22px_-10px_rgba(14,35,78,0.14)] cursor-pointer'
                }`}
              >
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider mb-1.5 ${
                    isCenter ? 'text-[#1E40AF]' : 'text-slate-400'
                  }`}
                >
                  Pertanyaan 0{idx + 1}
                </span>
                <h3
                  className={`font-bold text-[#0E234E] leading-snug ${
                    isCenter ? 'text-sm sm:text-base' : 'text-xs sm:text-sm'
                  }`}
                >
                  {item.q}
                </h3>
                {isCenter && (
                  <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed mt-2.5">
                    {item.a}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Carousel Dots */}
      <div className="flex items-center justify-center gap-1.5 pt-0.5">
        {FAQ_ITEMS.map((item, idx) => (
          <button
            key={item.q}
            type="button"
            aria-label={`Pilih pertanyaan ${idx + 1}`}
            onClick={() => setCenterIndex(idx)}
            className={`h-2 rounded-full transition-all duration-300 cursor-pointer focus:outline-none ${
              idx === centerIndex ? 'w-6 bg-[#1E40AF]' : 'w-2 bg-slate-300'
            }`}
          />
        ))}
      </div>

      {/* Ajukan Pertanyaan Lain -> Gmail */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-1">
        <span className="text-xs text-slate-500">
          Belum menemukan jawaban yang Anda cari?
        </span>
        <a
          href="https://mail.google.com/mail/?view=cm&fs=1&to=layanankredika@gmail.com&su=Pertanyaan%20Lain%20Seputar%20Kredika"
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onSecondaryContact?.()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF] text-xs font-bold transition-colors cursor-pointer focus:outline-none"
        >
          <Mail className="w-3.5 h-3.5" />
          <span>Ajukan Pertanyaan Lain</span>
        </a>
      </div>

      {/* Adaptive Bottom Card: Ringkasan Syarat Lolos KUR */}
      {showKurSummary && (
        <aside className="relative overflow-hidden bg-[linear-gradient(135deg,#0E234E_0%,#153370_50%,#1E40AF_100%)] border border-blue-400/25 text-white rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-md">
          <BlueFrameParticles density="tall" />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-[#93C5FD] shrink-0">
                <Landmark className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold">Ringkasan Syarat Lolos KUR</h3>
                <p className="text-xs text-blue-100/85">
                  Acuan standar perbankan sebelum Anda mengajukan modal usaha
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {showKurAction ? (
                <button
                  type="button"
                  onClick={() => onOpenSimulator('kur')}
                  className="py-2 px-4 rounded-xl bg-white hover:bg-blue-50 text-[#0E234E] text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#1E40AF]" />
                  <span>Hitung Simulasi Pinjaman KUR</span>
                </button>
              ) : (
                primaryActionLabel &&
                onPrimaryAction && (
                  <button
                    type="button"
                    onClick={onPrimaryAction}
                    className="py-2 px-4 rounded-xl bg-white hover:bg-blue-50 text-[#0E234E] text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#1E40AF]" />
                    <span>{primaryActionLabel}</span>
                  </button>
                )
              )}
              {onSecondaryContact && (
                <a
                  href="https://mail.google.com/mail/?view=cm&fs=1&to=layanankredika@gmail.com&su=Layanan%20Pendampingan%20UMKM%20Kredika"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onSecondaryContact}
                  className="py-2 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-blue-50 text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Mail className="w-4 h-4 text-[#93C5FD]" />
                  <span>Email: layanankredika@gmail.com</span>
                </a>
              )}
            </div>
          </div>

          <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="flex items-center justify-between p-3 rounded-xl bg-white/10">
              <span className="text-blue-100">Suku Bunga Acuan KUR</span>
              <span className="font-bold text-[#93C5FD] tabular-nums">3% (≤10 jt) · 6%–7%</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-white/10">
              <span className="text-blue-100">Minimal Histori Kas</span>
              <span className="font-bold text-white tabular-nums">90 Hari (3 Bulan)</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-white/10">
              <span className="text-blue-100">Rasio DSCR Ideal</span>
              <span className="font-bold text-[#93C5FD] tabular-nums">Minimal 1,5x</span>
            </div>
          </div>

          <div className="relative z-10 px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/15 flex items-center gap-2.5 text-xs text-blue-50">
            <ShieldCheck className="w-4 h-4 text-[#93C5FD] shrink-0" />
            <span>
              Jaga margin kotor HPP di atas <strong className="text-white">40%</strong> dan pastikan piutang pelanggan tertagih tepat waktu agar skor kelayakan tetap prima.
            </span>
          </div>
        </aside>
      )}
    </section>
  );
};
