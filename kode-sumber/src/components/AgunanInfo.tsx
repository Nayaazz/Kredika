import { Landmark } from 'lucide-react';

interface AgunanInfoProps {
  /** Plafon yang sedang ditampilkan; catatan disesuaikan dengan batas Rp 100 juta. */
  plafon: number;
  className?: string;
}

const BATAS_TANPA_AGUNAN = 100_000_000;

/**
 * Catatan singkat: plafon di atas Rp 100 juta sudah masuk KUR Kecil (wajib agunan),
 * plus penjelasan ringkas pinjaman dengan agunan. Sengaja pendek; detail syarat tiap bank
 * berbeda sehingga pengguna diarahkan mencari sendiri.
 */
export function AgunanInfo({ plafon, className = '' }: AgunanInfoProps) {
  if (plafon <= BATAS_TANPA_AGUNAN) return null;

  return (
    <div
      className={`rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-[11px] sm:text-xs text-amber-950 leading-relaxed ${className}`}
    >
      <div className="flex items-start gap-2">
        <Landmark className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-700" />
        <div className="space-y-1.5">
          <p>
            <strong>Rp 100 juta pertama</strong> bisa tanpa agunan tambahan (KUR Mikro). Bagian di atasnya
            sampai <strong>Rp 150 juta</strong> masuk KUR Kecil, yang umumnya memakai{' '}
            <strong>agunan tambahan</strong> dan NPWP aktif.
          </p>
          <details className="group">
            <summary className="cursor-pointer font-semibold text-amber-900 hover:underline">
              Apa itu pinjaman dengan agunan?
            </summary>
            <div className="mt-1.5 space-y-1">
              <p>
                Pinjaman yang dijamin aset Anda (misalnya sertifikat tanah/bangunan atau BPKB kendaraan).
                Aset itu tetap milik Anda, tetapi bisa disita bank bila cicilan macet.
              </p>
              <p className="font-semibold">Biasanya dipakai untuk:</p>
              <ul className="list-disc pl-4 space-y-0.5">
                <li>Modal kerja besar, misalnya stok bahan baku atau barang dagangan.</li>
                <li>Investasi usaha: mesin, peralatan, renovasi, atau membuka cabang.</li>
                <li>Mengambil plafon lebih besar dengan tenor lebih panjang.</li>
              </ul>
              <p>
                Syarat, bunga, dan jenis agunan tiap bank berbeda. Cari informasinya sendiri di internet atau
                tanyakan langsung ke bank penyalur.
              </p>
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}
