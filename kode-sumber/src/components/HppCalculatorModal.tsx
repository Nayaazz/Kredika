import React, { useMemo, useState } from 'react';
import { Calculator, Package, X } from 'lucide-react';
import { formatIDR, formatInputDots, parseDigits, formatDec } from '../data/mockData';
import { AnimatedBlueBackdrop } from './AnimatedBlueBackdrop';

interface HppCalculatorModalProps {
  open: boolean;
  onClose: () => void;
  onUseInTransaction?: (amount: number, title: string) => void;
}

export const HppCalculatorModal: React.FC<HppCalculatorModalProps> = ({ open, onClose, onUseInTransaction }) => {
  const [productName, setProductName] = useState('');
  const [rawCostText, setRawCostText] = useState('');
  const [packagingCostText, setPackagingCostText] = useState('');
  const [overheadCostText, setOverheadCostText] = useState('');
  const [sellingPriceText, setSellingPriceText] = useState('');
  const [unitsSoldText, setUnitsSoldText] = useState('');

  const rawCost = parseDigits(rawCostText);
  const packagingCost = parseDigits(packagingCostText);
  const overheadCost = parseDigits(overheadCostText);
  const sellingPrice = parseDigits(sellingPriceText);
  const unitsSold = parseDigits(unitsSoldText);

  const hasUnitInputs =
    rawCost > 0 || packagingCost > 0 || overheadCost > 0 || sellingPrice > 0;
  const hasSalesInputs = hasUnitInputs && unitsSold > 0;

  const hppCalculation = useMemo(() => {
    const totalHpp = rawCost + packagingCost + overheadCost;
    const grossProfit = sellingPrice - totalHpp;
    const marginPercent = sellingPrice > 0 ? (grossProfit / sellingPrice) * 100 : 0;
    const hppRatio = sellingPrice > 0 ? (totalHpp / sellingPrice) * 100 : 0;
    const totalHppSold = totalHpp * unitsSold;
    const totalRevenueSold = sellingPrice * unitsSold;
    const totalProfitSold = grossProfit * unitsSold;
    return {
      totalHpp,
      grossProfit,
      marginPercent,
      hppRatio,
      totalHppSold,
      totalRevenueSold,
      totalProfitSold,
    };
  }, [rawCost, packagingCost, overheadCost, sellingPrice, unitsSold]);

  const handleReset = () => {
    setProductName('');
    setRawCostText('');
    setPackagingCostText('');
    setOverheadCostText('');
    setSellingPriceText('');
    setUnitsSoldText('');
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0E234E]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hpp-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-xl max-h-[90vh] bg-white rounded-2xl shadow-[0_24px_60px_-15px_rgba(14,35,78,0.42)] border-0 overflow-hidden flex flex-col"
      >
        {/* Dedicated HPP Header */}
        <div className="relative overflow-hidden px-5 py-3 bg-[linear-gradient(135deg,#0E234E_0%,#153370_50%,#1E40AF_100%)] text-white flex items-center justify-between gap-3 shrink-0">
          <AnimatedBlueBackdrop density="header" />
          <div className="relative z-10 flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-400/20 flex items-center justify-center text-amber-300 shrink-0">
              <Calculator className="w-4 h-4" />
            </div>
            <div>
              <h2 id="hpp-modal-title" className="text-sm sm:text-base font-bold tracking-tight">
                Kalkulator HPP &amp; Margin Produk
              </h2>
              <p className="text-[11px] text-blue-100/85">
                Hitung harga pokok per unit dan total HPP berdasarkan jumlah unit terjual
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kalkulator HPP"
            className="relative z-10 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1">
          <div className="space-y-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Produk / Menu Usaha
              </label>
              <input
                type="text"
                placeholder="Contoh: Paket Nasi Bento Spesial"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-[#0E234E] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/25"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Biaya Bahan Baku / Unit (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  value={rawCostText}
                  onChange={(e) => setRawCostText(formatInputDots(e.target.value))}
                  className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold tabular-nums text-[#0E234E] placeholder:text-slate-400"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kemasan &amp; Label (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  value={packagingCostText}
                  onChange={(e) => setPackagingCostText(formatInputDots(e.target.value))}
                  className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold tabular-nums text-[#0E234E] placeholder:text-slate-400"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Gas, Listrik &amp; Tenaga Kerja / Unit (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  value={overheadCostText}
                  onChange={(e) => setOverheadCostText(formatInputDots(e.target.value))}
                  className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold tabular-nums text-[#0E234E] placeholder:text-slate-400"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Harga Jual ke Pelanggan (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  value={sellingPriceText}
                  onChange={(e) => setSellingPriceText(formatInputDots(e.target.value))}
                  className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold tabular-nums text-[#1E40AF] placeholder:text-slate-400"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-[#EFF6FF] p-3.5 rounded-xl border border-[#BFDBFE]">
            <div>
              <span className="text-[11px] text-slate-600 block">Total HPP / Unit</span>
              <span
                className={`text-base font-bold tabular-nums ${
                  hppCalculation.totalHpp > 0 ? 'text-[#0E234E]' : 'text-slate-400'
                }`}
              >
                {formatIDR(hppCalculation.totalHpp)}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-600 block">Laba Kotor / Unit</span>
              <span
                className={`text-base font-bold tabular-nums ${
                  !hasUnitInputs
                    ? 'text-slate-400'
                    : hppCalculation.grossProfit >= 0
                      ? 'text-[#00875A]'
                      : 'text-rose-600'
                }`}
              >
                {formatIDR(hppCalculation.grossProfit)}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-600 block">Margin Keuntungan</span>
              <span
                className={`text-base font-bold tabular-nums ${
                  !hasUnitInputs || sellingPrice === 0
                    ? 'text-slate-400'
                    : hppCalculation.marginPercent >= 40
                      ? 'text-[#1E40AF]'
                      : 'text-amber-600'
                }`}
              >
                {formatDec(hppCalculation.marginPercent, 1)}%
              </span>
            </div>
          </div>

          {/* Total HPP Multiplication by Units Sold */}
          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#EFF6FF] text-[#1E40AF] flex items-center justify-center shrink-0">
                  <Package className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#0E234E]">
                    Perhitungan Total Unit Terjual
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Kalikan HPP per unit dengan jumlah produk yang terjual
                  </div>
                </div>
              </div>
              <div className="sm:w-40">
                <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                  Jumlah Unit Terjual
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  value={unitsSoldText}
                  onChange={(e) => setUnitsSoldText(formatInputDots(e.target.value))}
                  className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 text-sm font-bold tabular-nums text-[#0E234E] placeholder:text-slate-400"
                />
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-white border border-slate-200/80 text-xs flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-500 tabular-nums">
                <strong className={hppCalculation.totalHpp > 0 ? 'text-[#0E234E]' : 'text-slate-400'}>
                  {formatIDR(hppCalculation.totalHpp)}
                </strong>{' '}
                ×{' '}
                <strong className={unitsSold > 0 ? 'text-[#1E40AF]' : 'text-slate-400'}>
                  {unitsSold.toLocaleString('id-ID')} unit
                </strong>
              </span>
              <span
                className={`text-sm font-extrabold tabular-nums ${
                  hppCalculation.totalHppSold > 0 ? 'text-[#1E40AF]' : 'text-slate-400'
                }`}
              >
                = {formatIDR(hppCalculation.totalHppSold)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-white border border-slate-200/80">
                <span className="text-[10px] text-slate-500 block">Total HPP Terjual</span>
                <span
                  className={`font-bold tabular-nums ${
                    hppCalculation.totalHppSold > 0 ? 'text-[#0E234E]' : 'text-slate-400'
                  }`}
                >
                  {formatIDR(hppCalculation.totalHppSold)}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-white border border-slate-200/80">
                <span className="text-[10px] text-slate-500 block">Total Omzet Penjualan</span>
                <span
                  className={`font-bold tabular-nums ${
                    hppCalculation.totalRevenueSold > 0 ? 'text-[#1E40AF]' : 'text-slate-400'
                  }`}
                >
                  {formatIDR(hppCalculation.totalRevenueSold)}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200/80">
                <span className="text-[10px] text-[#00875A] block">Total Laba Kotor</span>
                <span
                  className={`font-bold tabular-nums ${
                    !hasSalesInputs
                      ? 'text-slate-400'
                      : hppCalculation.totalProfitSold >= 0
                        ? 'text-[#00875A]'
                        : 'text-rose-600'
                  }`}
                >
                  {formatIDR(hppCalculation.totalProfitSold)}
                </span>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Produk <strong>{productName || 'Anda'}</strong> memiliki rasio HPP{' '}
            <strong className="tabular-nums">{formatDec(hppCalculation.hppRatio, 1)}%</strong>. Standar margin laba kotor sehat UMKM agar tahan terhadap fluktuasi harga bahan baku adalah ≥ 40%.
          </p>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={handleReset}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-500 hover:text-[#0E234E] hover:bg-slate-200/60 transition-colors cursor-pointer"
          >
            Reset Hitungan
          </button>
          {onUseInTransaction && (
            <button
              type="button"
              disabled={hppCalculation.totalHppSold <= 0}
              onClick={() =>
                onUseInTransaction(
                  hppCalculation.totalHppSold,
                  `HPP ${productName.trim() || 'Produk'} (${unitsSold.toLocaleString('id-ID')} unit)`
                )
              }
              className="px-4 py-2 rounded-lg border border-[#1E40AF] text-[#1E40AF] hover:bg-blue-50 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold transition-colors cursor-pointer"
            >
              Catat Total HPP ke Transaksi
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-[#0E234E] hover:bg-[#1E40AF] text-white text-xs font-bold transition-colors cursor-pointer"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
};
