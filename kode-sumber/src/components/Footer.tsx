import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  FileText,
  Info,
  Landmark,
  Mail,
  Scale,
  ShieldCheck,
  X,
} from 'lucide-react';
import { PageRoute } from '../types';
import {
  FOOTER_GUIDE_ORDER,
  FOOTER_GUIDES,
  FooterGuideTopicId,
} from '../data/footerGuides';
import { isServerMode } from '../utils/serverApi';
import { AnimatedBlueBackdrop } from './AnimatedBlueBackdrop';

interface FooterProps {
  isLoggedIn: boolean;
  onNavigate: (route: PageRoute) => void;
  onOpenSimulator: (tab: 'kur' | 'kur-syarat' | 'hpp') => void;
  onOpenReportPreview?: () => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
  onShowToast: (message: string) => void;
  onResetDemoData?: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  isLoggedIn,
  onNavigate,
  onOpenSimulator,
  onOpenReportPreview,
  onOpenAuth,
  onShowToast,
  onResetDemoData,
}) => {
  const [activeGuideId, setActiveGuideId] = useState<FooterGuideTopicId | null>(null);

  const activeGuide = activeGuideId ? FOOTER_GUIDES[activeGuideId] : null;

  useEffect(() => {
    if (!activeGuideId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveGuideId(null);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [activeGuideId]);

  const handleOpenGuide = (topicId: FooterGuideTopicId) => {
    setActiveGuideId(topicId);
  };

  const handleEmailClick = () => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText('layanankredika@gmail.com').catch(() => {});
    }
    onShowToast('Alamat email layanankredika@gmail.com disalin & aplikasi email siap dihubungkan.');
  };

  const handleDownloadGuidePdf = async (topicId: FooterGuideTopicId) => {
    const { downloadKredikaGuidePdf } = await import('../utils/kredikaGuidePdf');
    await downloadKredikaGuidePdf(topicId);
    onShowToast(`PDF "${FOOTER_GUIDES[topicId].shortLabel}" berhasil diunduh.`);
  };

  const handleRelatedAction = () => {
    if (!activeGuide) return;
    const target = activeGuide.relatedTarget;
    setActiveGuideId(null);

    if (target === 'kur') {
      onOpenSimulator('kur');
      return;
    }
    if (target === 'hpp') {
      onOpenSimulator('hpp');
      return;
    }
    if (target === 'report') {
      if (isLoggedIn && onOpenReportPreview) {
        onOpenReportPreview();
      } else if (onOpenAuth) {
        onOpenAuth('login');
        onShowToast('Masuk terlebih dahulu untuk melihat Laporan Toko langsung dari pembukuan Anda.');
      }
      return;
    }
    if (target === 'transaksi') {
      if (isLoggedIn) {
        onNavigate('transaksi');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (onOpenAuth) {
        onOpenAuth('register');
      }
      return;
    }
    if (target === 'beranda-berkas') {
      if (isLoggedIn) {
        onNavigate('beranda');
        setTimeout(() => {
          document.getElementById('section-kelayakan')?.scrollIntoView({ behavior: 'smooth' });
        }, 80);
      } else {
        document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  return (
    <>
      <footer
        id="tentang"
        style={{ fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif" }}
        className="w-full bg-white/75 backdrop-blur-xs border-t border-slate-200/80 mt-2 scroll-mt-20"
      >
        {/* Top Regulatory Disclaimer Strip */}
        <div className="w-full bg-[#EFF6FF]/90 py-2.5 px-4 sm:px-8 border-b border-[#DBEAFE]">
          <p className="max-w-5xl mx-auto text-center text-[#0E234E] text-xs leading-snug">
            <Info className="w-3.5 h-3.5 text-[#1E40AF] inline-block align-[-2px] mr-1" />
            <strong className="font-bold">Catatan Penting:</strong> Perhitungan dan estimasi di Kredika disusun sebagai bahan persiapan pembukuan usaha Anda, bukan keputusan persetujuan kredit dari pihak bank.{' '}
            {isServerMode()
              ? 'Saat Anda masuk akun, catatan tersimpan di server Kredika serta dicadangkan sementara di perangkat untuk akses offline.'
              : 'Dalam mode lokal ini, catatan tersimpan langsung di perangkat Anda.'}
          </p>
        </div>

        {/* Main 3-Column Footer Grid */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 lg:gap-8 pb-4">
            {/* Column 1: Brand & Mission */}
            <div className="md:col-span-5 flex flex-col items-start gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#00A06F]">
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
                </div>
                <span className="text-[20px] font-extrabold text-[#0E234E] tracking-tight">
                  Kredika
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#DBEAFE] text-[#0E234E]">
                  Pembukuan UMKM
                </span>
              </div>
              <p className="text-[13px] leading-relaxed text-slate-600 max-w-md">
                Mendampingi pemilik warung, toko, hingga usaha kuliner di Indonesia mencatat arus kas harian, menghitung modal pokok (HPP), dan menyiapkan laporan rapi agar siap mengakses pembiayaan usaha di tahun 2026.
              </p>
            </div>

            {/* Column 2: Navigasi Pintar */}
            <div className="md:col-span-3 flex flex-col">
              <h4 className="text-sm font-bold text-[#0E234E] mb-3.5">Navigasi Pintar</h4>
              <ul className="space-y-2.5 text-[13px] text-slate-600">
                <li>
                  <button
                    type="button"
                    onClick={() => handleOpenGuide('katalog-laporan')}
                    className="inline-flex items-center gap-1.5 hover:text-[#1E40AF] transition-colors cursor-pointer text-left"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#1E40AF] shrink-0" />
                    <span>Katalog Laporan Toko</span>
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleOpenGuide('simulasi-kur')}
                    className="inline-flex items-center gap-1.5 hover:text-[#1E40AF] transition-colors cursor-pointer text-left"
                  >
                    <Landmark className="w-3.5 h-3.5 text-[#1E40AF] shrink-0" />
                    <span>Simulasi Pembiayaan &amp; KUR</span>
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleOpenGuide('panduan-hpp')}
                    className="inline-flex items-center gap-1.5 hover:text-[#1E40AF] transition-colors cursor-pointer text-left"
                  >
                    <Calculator className="w-3.5 h-3.5 text-[#1E40AF] shrink-0" />
                    <span>Panduan Hitung HPP Digital</span>
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleOpenGuide('panduan-hukum')}
                    className="inline-flex items-center gap-1.5 hover:text-[#1E40AF] transition-colors cursor-pointer text-left"
                  >
                    <Scale className="w-3.5 h-3.5 text-[#1E40AF] shrink-0" />
                    <span>Panduan Hukum &amp; Ketentuan</span>
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleOpenGuide('kebijakan-privasi')}
                    className="inline-flex items-center gap-1.5 hover:text-[#1E40AF] transition-colors cursor-pointer text-left"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[#1E40AF] shrink-0" />
                    <span>Kebijakan Privasi Data</span>
                  </button>
                </li>
              </ul>
            </div>

            {/* Column 3: Pendampingan UMKM */}
            <div className="md:col-span-4 flex flex-col">
              <h4 className="text-sm font-bold text-[#0E234E] mb-3.5">Pendampingan UMKM</h4>
              <ul className="space-y-2.5 text-[13px] text-slate-600">
                <li>
                  <a
                    href="mailto:layanankredika@gmail.com?subject=Konsultasi%20Pembukuan%20UMKM%20Kredika%202026"
                    onClick={handleEmailClick}
                    className="inline-flex items-center gap-2 hover:text-[#1E40AF] underline decoration-slate-300 hover:decoration-[#1E40AF] underline-offset-2 transition-colors cursor-pointer text-left"
                  >
                    <Mail className="w-4 h-4 text-[#1E40AF] shrink-0" />
                    <span>Email Layanan: layanankredika@gmail.com</span>
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleOpenGuide('panduan-kur-mikro')}
                    className="inline-flex items-center gap-2 hover:text-[#1E40AF] transition-colors cursor-pointer text-left"
                  >
                    <ClipboardCheck className="w-4 h-4 text-[#1E40AF] shrink-0" />
                    <span>Panduan KUR Mikro 2026 (PDF)</span>
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenSimulator('kur-syarat')}
                    className="inline-flex items-center gap-2 hover:text-[#1E40AF] transition-colors cursor-pointer text-left"
                  >
                    <Clock className="w-4 h-4 text-[#1E40AF] shrink-0" />
                    <span>Konsultasi Syarat &amp; Cicilan</span>
                  </button>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom Copyright & Local Storage Row */}
          <div className="pt-3.5 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <p>© 2026 Kredika Indonesia. Seluruh hak cipta dilindungi undang-undang.</p>
            <div className="flex flex-wrap items-center gap-3 font-medium">
              <span className="inline-flex items-center gap-1.5 text-slate-700">
                <ShieldCheck className="w-4 h-4 text-[#1E40AF]" />
                <span>Penyimpanan Data Aktif</span>
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>Siap UMKM 2026</span>
              {onResetDemoData && (
                <>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={onResetDemoData}
                    className="text-slate-600 hover:text-[#1E40AF] underline underline-offset-2 cursor-pointer"
                  >
                    Reset Data Demo
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </footer>

      {/* Modal Panduan & Dokumen PDF Terpadu */}
      {activeGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0E234E]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={activeGuide.title}
          onClick={() => setActiveGuideId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif" }}
            className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-white rounded-2xl shadow-[0_24px_60px_-15px_rgba(14,35,78,0.42)] border-0 overflow-hidden"
          >
            {/* Modal Header */}
            <div className="relative overflow-hidden px-5 py-4 bg-[linear-gradient(135deg,#0E234E_0%,#153370_50%,#1E40AF_100%)] text-white flex items-start justify-between gap-3 shrink-0">
              <AnimatedBlueBackdrop density="header" />
              <div className="relative z-10 space-y-1">
                <div className="flex items-center gap-2 text-[11px] font-semibold text-[#93C5FD]">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Pustaka Panduan &amp; PDF Kredika · {activeGuide.docCode}</span>
                </div>
                <h3 className="text-base sm:text-lg font-bold leading-snug">
                  {activeGuide.title}
                </h3>
                <p className="text-xs text-blue-100/90">{activeGuide.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveGuideId(null)}
                aria-label="Tutup panduan"
                className="relative z-10 w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Connected Tabs across all Footer PDF guides */}
            <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto shrink-0">
              {FOOTER_GUIDE_ORDER.map((topicId) => {
                const item = FOOTER_GUIDES[topicId];
                const isSelected = topicId === activeGuide.id;
                return (
                  <button
                    key={topicId}
                    type="button"
                    onClick={() => setActiveGuideId(topicId)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#1E40AF] text-white'
                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-blue-50 hover:text-[#1E40AF]'
                    }`}
                  >
                    {item.shortLabel}
                  </button>
                );
              })}
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-4 text-sm text-slate-700">
              <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-xs sm:text-[13px] text-[#0E234E] leading-relaxed">
                {activeGuide.summary}
              </div>

              <div className="grid grid-cols-1 gap-3">
                {activeGuide.sections.map((sec) => (
                  <div
                    key={sec.heading}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1"
                  >
                    <div className="text-xs sm:text-sm font-bold text-[#0E234E] flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-[#00875A] shrink-0" />
                      <span>{sec.heading}</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed pl-5.5">
                      {sec.body}
                    </p>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <h4 className="text-xs sm:text-sm font-bold text-[#0E234E]">
                  {activeGuide.tableTitle}
                </h4>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-[#0E234E] font-bold">
                      <tr>
                        {activeGuide.tableHead.map((h) => (
                          <th key={h} className="px-3 py-2 border-b border-slate-200">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {activeGuide.tableRows.map((row) => (
                        <tr key={row[0]}>
                          <td className="px-3 py-2 font-semibold text-[#0E234E]">{row[0]}</td>
                          <td className="px-3 py-2 text-slate-600">{row[1]}</td>
                          <td className="px-3 py-2 text-slate-600">{row[2]}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
                <span>Transaksi dan panduan usaha ini dibantu oleh perhitungan Kredika.</span>
                <a
                  href={`mailto:layanankredika@gmail.com?subject=${encodeURIComponent(
                    `Pertanyaan ${activeGuide.shortLabel} - Kredika 2026`
                  )}`}
                  onClick={handleEmailClick}
                  className="inline-flex items-center gap-1 font-semibold text-[#1E40AF] hover:underline"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Hubungi layanankredika@gmail.com</span>
                </a>
              </div>
            </div>

            {/* Modal Footer Actions */}
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleRelatedAction}
                className="px-4 py-2 rounded-xl bg-white hover:bg-blue-50 text-[#1E40AF] border border-[#BFDBFE] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>{activeGuide.relatedActionLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveGuideId(null)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/70 cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadGuidePdf(activeGuide.id)}
                  className="px-4 py-2 rounded-xl bg-[#0E234E] hover:bg-[#1E40AF] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh PDF</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
