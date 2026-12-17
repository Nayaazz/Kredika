# Kredika UMKM — Pembukuan Kas, HPP & Simulasi KUR

Aplikasi web progresif (PWA) berbasis React, TypeScript, Tailwind CSS, dan backend PHP + MySQL/MariaDB untuk membantu pelaku UMKM Indonesia mencatat arus kas harian/bulanan, mengelola utang-piutang, menghitung Harga Pokok Penjualan (HPP), menyimulasikan kelayakan KUR (Super Mikro 3%, Mikro 6%–7%, Kecil 8%–9%), serta mengekspor Surat Laporan Keuangan Usaha (PDF & CSV).

## Fitur Utama

- **Pembukuan Multi-Outlet & Fleksibel:** Mendukung pencatatan harian maupun rekap sekaligus per bulan (hingga 24 bulan terakhir).
- **Kalkulator HPP & Margin:** Menghitung modal pokok produk dan margin kotor (acuan sehat ≥ 40%) serta mencatat total HPP langsung ke transaksi.
- **Manajemen Utang & Piutang:** Pelacakan jatuh tempo, pengingat bertahap, dan sinkronisasi pembayaran ke Buku Kas.
- **Simulasi & Kelayakan KUR 2026:** Mengacu pada Permenko Perekonomian No. 1 Tahun 2026 (bunga 3% Super Mikro maks. Rp 10 juta, 6%–7% Mikro, 8%–9% Kecil > Rp 100 juta; tarif berjenjang untuk perdagangan non-ekspor, sektor produksi 6%) dengan uji DSCR ≥ 1,5x dan batas skala 3× omzet.
- **Ekspor Laporan PDF & CSV:** Surat Laporan Keuangan Usaha siap cetak per outlet maupun konsolidasi.
- **Mode Offline & Sinkronisasi Aman:** Antrean offline (IndexedDB + `localStorage`) dengan *optimistic locking* (`data_version` / HTTP `409`) di server.

## Coba Demo

Buka aplikasi, lalu klik **Coba Mode Demo**. Tidak perlu daftar, data contoh sudah tersedia dan tidak dikirim ke server.

## Struktur Proyek

```text
kredika/
├── database/              # Skema SQL & migrasi MariaDB/MySQL
├── htdocs/                # Backend PHP (api/) dan .htaccess
├── kode-sumber/           # Kode sumber frontend React + TypeScript + Vite
└── kredika-config.example.php
```

## Menjalankan di Lokal (Frontend)

Prasyarat: Node.js 20+

```bash
cd kode-sumber
npm install
npm run dev
```

Untuk memeriksa tipe TypeScript dan membangun hasil produksi:

```bash
npm run lint
npm run build
```

## Konfigurasi Backend (PHP + MySQL/MariaDB)

1. Import `database/database.sql` ke database MySQL/MariaDB Anda.
2. Salin `kredika-config.example.php` menjadi `kredika-config.php` di luar folder web (atau `htdocs/api/config.php` jika hosting membatasi `open_basedir`), lalu isi kredensial database dan API key Brevo.
3. Jalankan `npm run build` di `kode-sumber/`, lalu unggah isi `kode-sumber/dist/` beserta folder `htdocs/api/` ke root web hosting Anda dengan HTTPS aktif.
