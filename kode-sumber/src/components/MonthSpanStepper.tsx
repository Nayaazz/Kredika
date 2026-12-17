import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface MonthSpanStepperProps {
  value: number;
  min?: number;
  max?: number;
  onChange: (nextSpan: number) => void;
  ariaLabel?: string;
}

export const MonthSpanStepper: React.FC<MonthSpanStepperProps> = ({
  value,
  min = 1,
  max = 24,
  onChange,
  ariaLabel = 'Rentang bulan pencatatan',
}) => {
  const [textValue, setTextValue] = useState(String(value));

  useEffect(() => {
    setTextValue(String(value));
  }, [value]);

  const clampValue = (num: number) => Math.min(max, Math.max(min, Math.round(num)));

  const commitText = () => {
    const digits = textValue.replace(/\D/g, '');
    if (!digits) {
      const resetVal = clampValue(value || min);
      setTextValue(String(resetVal));
      onChange(resetVal);
      return;
    }
    const clamped = clampValue(parseInt(digits, 10));
    setTextValue(String(clamped));
    onChange(clamped);
  };

  const handleInputChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 2);
    setTextValue(digits);
    if (!digits) return;
    const parsed = parseInt(digits, 10);
    if (parsed >= min && parsed <= max) {
      onChange(parsed);
    } else if (parsed > max) {
      setTextValue(String(max));
      onChange(max);
    }
  };

  const step = (delta: number) => {
    const next = clampValue(value + delta);
    setTextValue(String(next));
    onChange(next);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      step(1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      step(-1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      commitText();
    }
  };

  return (
    <div className="inline-flex items-stretch h-10 rounded-xl bg-white border border-slate-300 shadow-xs overflow-hidden focus-within:border-[#1E40AF] focus-within:ring-2 focus-within:ring-[#1E40AF]/15">
      <div className="flex items-center pl-3 pr-2.5 gap-1.5">
        <input
          type="text"
          inputMode="numeric"
          aria-label={ariaLabel}
          value={textValue}
          onChange={(e) => handleInputChange(e.target.value)}
          onBlur={commitText}
          onKeyDown={handleKeyDown}
          className="w-9 text-center text-sm font-extrabold text-[#0E234E] tabular-nums bg-transparent focus:outline-none"
        />
        <span className="text-xs font-semibold text-slate-500 select-none whitespace-nowrap">
          Bulan
        </span>
      </div>

      <div className="flex flex-col w-8 border-l border-slate-200 divide-y divide-slate-200 bg-slate-50/70">
        <button
          type="button"
          onClick={() => step(1)}
          disabled={value >= max}
          aria-label="Tambah jumlah bulan"
          className="flex-1 flex items-center justify-center text-[#0E234E] hover:bg-[#EFF6FF] hover:text-[#1E40AF] disabled:opacity-35 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-default"
        >
          <ChevronUp className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => step(-1)}
          disabled={value <= min}
          aria-label="Kurangi jumlah bulan"
          className="flex-1 flex items-center justify-center text-[#0E234E] hover:bg-[#EFF6FF] hover:text-[#1E40AF] disabled:opacity-35 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-default"
        >
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
