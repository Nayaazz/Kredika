export type FooterGuideTopicId =
  | 'katalog-laporan'
  | 'simulasi-kur'
  | 'panduan-hpp'
  | 'panduan-hukum'
  | 'kebijakan-privasi'
  | 'panduan-kur-mikro';

export interface FooterGuideSection {
  heading: string;
  body: string;
}

export interface FooterGuideDocument {
  id: FooterGuideTopicId;
  shortLabel: string;
  docCode: string;
  title: string;
  subtitle: string;
  summary: string;
  sections: FooterGuideSection[];
  tableTitle: string;
  tableHead: [string, string, string];
  tableRows: [string, string, string][];
  relatedActionLabel: string;
  relatedTarget: 'report' | 'kur' | 'hpp' | 'beranda-berkas' | 'transaksi';
  fileName: string;
}

export const FOOTER_GUIDES: Record<FooterGuideTopicId, FooterGuideDocument> = {
  'katalog-laporan': {
    id: 'katalog-laporan',
    shortLabel: 'Katalog Laporan',
    docCode: 'KRD-KAT-2026/01',
    title: 'Katalog Laporan Toko & Struktur Pembukuan UMKM 2026',
    subtitle: 'Panduan lengkap jenis laporan keuangan yang otomatis disusun Kredika per cabang maupun konsolidasi.',
    summary:
      'Setiap transaksi pemasukan, HPP, operasional, aset, utang, dan piutang yang Anda catat di Kredika dirangkum otomatis menjadi surat laporan resmi berstandar perbankan UMKM (PDF & CSV).',
    sections: [
      {
        heading: '1. Laporan Arus Kas & Penjualan Bulanan',
        body: 'Menampilkan rekap pemasukan (omzet), Harga Pokok Penjualan (HPP), beban operasional, belanja aset, dan laba bersih per bulan dalam rentang 3, 6, 12, hingga 24 bulan terakhir.',
      },
      {
        heading: '2. Laporan Multi-Outlet & Konsolidasi Usaha',
        body: 'Pemilik usaha dengan lebih dari satu toko/cabang (termasuk usaha rumahan atau jualan dari rumah) dapat mencetak laporan khusus per lokasi toko maupun laporan gabungan seluruh outlet.',
      },
      {
        heading: '3. Rekapitulasi Posisi Utang & Piutang Mitra',
        body: 'Melampirkan daftar tagihan piutang pelanggan beserta jatuh tempo penagihan serta daftar kewajiban utang ke pemasok/lembaga pembiayaan sebagai bahan evaluasi rasio cicilan (DSCR).',
      },
    ],
    tableTitle: 'Daftar Format Laporan Tersedia di Kredika 2026',
    tableHead: ['Jenis Laporan', 'Format Ekspor', 'Kegunaan Utama'],
    tableRows: [
      ['Surat Laporan Rekapitulasi Toko', 'PDF Formal & CSV', 'Lampiran pengajuan modal bank/KUR & arsip bulanan'],
      ['Laporan Konsolidasi Multi-Outlet', 'PDF Formal & CSV', 'Evaluasi performa gabungan seluruh cabang toko'],
      ['Rincian Utang & Piutang Usaha', 'PDF & Ringkasan Kas', 'Kontrol jatuh tempo mitra ritel & pemasok bahan'],
      ['Rekap Transaksi Harian / Sekaligus', 'Tabel Digital & PDF', 'Audit kronologis pencatatan kas selama 90+ hari'],
    ],
    relatedActionLabel: 'Buka Pratinjau Laporan Toko',
    relatedTarget: 'report',
    fileName: 'Katalog_Laporan_Toko_Kredika_2026.pdf',
  },
  'simulasi-kur': {
    id: 'simulasi-kur',
    shortLabel: 'Simulasi KUR',
    docCode: 'KRD-SIM-2026/02',
    title: 'Panduan Simulasi Pembiayaan & Kelayakan Kredit Usaha (2026)',
    subtitle: 'Penjelasan rumus batas maksimal pinjaman (limit kredit), tenor cicilan, dan rasio DSCR sebelum mengajukan ke bank.',
    summary:
      'Simulasi Pembiayaan Kredika membantu pelaku UMKM menghitung kapasitas angsuran bulanan secara realistis berdasarkan laba bersih aktual toko, bukan sekadar perkiraan.',
    sections: [
      {
        heading: '1. Prinsip Debt Service Coverage Ratio (DSCR)',
        body: 'Perbankan menilai kemampuan bayar dari rasio laba bersih terhadap total seluruh cicilan bulanan (cicilan baru ditambah cicilan utang berjalan). Kredika memakai batas DSCR minimal 1,5x serta membatasi estimasi plafon maksimal 3x rata-rata omzet bulanan agar tetap realistis.',
      },
      {
        heading: '2. Suku Bunga Acuan & Pilihan Tenor',
        body: 'Sesuai Permenko Perekonomian No. 1 Tahun 2026, suku bunga efektif adalah 3% per tahun untuk KUR Super Mikro (maksimal Rp 10 juta), 6% untuk akad pertama dan sektor produksi, atau berjenjang untuk pinjaman berulang di sektor perdagangan non-ekspor (KUR Mikro 6%–7% maks. 2 akad; KUR Kecil 6%–9% untuk plafon > Rp 100 juta). Tenor tersedia 12, 24, hingga 36 bulan.',
      },
      {
        heading: '3. Keterkaitan dengan Catatan Transaksi & Utang',
        body: 'Angka laba bersih pada simulasi ditarik langsung dari pembukuan Anda dan disarankan tetap memperhitungkan sisa kewajiban utang aktif di menu Utang Usaha.',
      },
    ],
    tableTitle: 'Parameter Evaluasi Simulasi Pembiayaan Kredika 2026',
    tableHead: ['Indikator', 'Ambang Ideal', 'Dampak terhadap Batas Pinjaman'],
    tableRows: [
      ['Rasio Cicilan / Laba (DSCR)', 'DSCR >= 1,5x', 'Menjamin cicilan tidak mengganggu modal kerja'],
      ['Margin Laba Bersih', '>= 15% dari Omzet', 'Meningkatkan batas pinjaman aman yang disetujui'],
      ['Kontinuitas Pembukuan', 'Minimal 3 Bulan Beruntun', 'Membuktikan stabilitas usaha ke analis bank'],
      ['Posisi Utang Berjalan', 'Rasio Utang < 30% Kas', 'Menjaga skor kelayakan tetap berada di Grade A/B+'],
    ],
    relatedActionLabel: 'Buka Simulasi KUR Sekarang',
    relatedTarget: 'kur',
    fileName: 'Panduan_Simulasi_Pembiayaan_KUR_2026.pdf',
  },
  'panduan-hpp': {
    id: 'panduan-hpp',
    shortLabel: 'Panduan HPP',
    docCode: 'KRD-HPP-2026/03',
    title: 'Panduan Hitung HPP Digital & Strategi Margin Usaha 2026',
    subtitle: 'Cara menentukan Harga Pokok Penjualan (HPP) dan harga jual yang sehat agar laba tidak tergerus.',
    summary:
      'Kesalahan paling umum UMKM adalah mencampur modal bahan baku dengan biaya operasional atau menetapkan harga jual tanpa menghitung kemasan dan penyusutan. Kredika memisahkan HPP agar margin terlihat akurat.',
    sections: [
      {
        heading: '1. Komponen Utama HPP Produk',
        body: 'HPP mencakup seluruh biaya langsung yang membentuk produk/barang dagangan: harga kulakan atau bahan baku utama, bumbu/pelengkap, kemasan langsung, serta ongkos kirim masuk barang.',
      },
      {
        heading: '2. Pemisahan HPP dan Beban Operasional (Opex)',
        body: 'Biaya listrik toko, sewa tempat, gaji admin, dan kuota internet dicatat pada kategori Operasional agar rasio margin kotor (Omzet dikurangi HPP) dapat dipantau secara presisi.',
      },
      {
        heading: '3. Standar Margin Kotor Sehat',
        body: 'Untuk usaha ritel dan kuliner mikro, rasio total beban (HPP + operasional) sebaiknya berada di bawah 70% dari omzet sehingga tersedia ruang cukup untuk menutup operasional dan menyisihkan laba bersih.',
      },
    ],
    tableTitle: 'Rumus Praktis & Tolok Ukur HPP UMKM 2026',
    tableHead: ['Komponen Hitung', 'Rumus Dasar', 'Target Sehat'],
    tableRows: [
      ['HPP per Unit', '(Total Bahan + Kemasan) / Jumlah Unit', 'Tercatat per produk terlaris'],
      ['Rasio Total Beban terhadap Omzet', '((HPP + Operasional) / Omzet) x 100%', '<= 70% dari omzet'],
      ['Margin Kotor', '((Omzet - HPP) / Omzet) x 100%', '>= 40% (Sehat & Terkendali)'],
      ['Harga Jual Minimal', 'HPP per Unit + Target Margin + Cadangan Rusak', 'Menutup Opex & sisakan laba bersih'],
    ],
    relatedActionLabel: 'Buka Kalkulator HPP Digital',
    relatedTarget: 'hpp',
    fileName: 'Panduan_Hitung_HPP_Digital_Kredika_2026.pdf',
  },
  'panduan-hukum': {
    id: 'panduan-hukum',
    shortLabel: 'Panduan Hukum',
    docCode: 'KRD-HKM-2026/04',
    title: 'Panduan Hukum, Ketentuan Layanan & Standar Pembukuan UMKM 2026',
    subtitle: 'Acuan legalitas usaha mikro, ketentuan penggunaan simulasi Kredika, dan standar pencatatan SAK-EMKM.',
    summary:
      'Dokumen ini menjelaskan batas tanggung jawab layanan Kredika sebagai alat bantu pencatatan mandiri sekaligus panduan kelengkapan dokumen hukum yang umumnya dibutuhkan bank di Indonesia pada tahun 2026.',
    sections: [
      {
        heading: '1. Sifat Layanan & Disclaimer Matematis',
        body: 'Skor Kelayakan Usaha, simulasi plafon KUR, dan proyeksi arus kas di Kredika merupakan perhitungan matematis independen untuk edukasi dan persiapan internal UMKM, bukan keputusan persetujuan kredit resmi dari bank.',
      },
      {
        heading: '2. Kepatuhan Pencatatan Berbasis SAK-EMKM',
        body: 'Struktur pencatatan pemasukan, HPP, biaya operasional, aset, utang, dan piutang di Kredika disusun selaras dengan prinsip sederhana Standar Akuntansi Keuangan Entitas Mikro, Kecil, dan Menengah (SAK-EMKM).',
      },
      {
        heading: '3. Dokumen Legalitas Usaha yang Disarankan',
        body: 'Pelaku usaha disarankan menyiapkan e-KTP, Kartu Keluarga, Nomor Induk Berusaha (NIB) melalui sistem OSS Berbasis Risiko (atau Surat Keterangan Usaha dari kelurahan), serta NPWP apabila mengajukan plafon di atas Rp 50 juta.',
      },
    ],
    tableTitle: 'Ringkasan Ketentuan Hukum & Kepatuhan Berkas UMKM 2026',
    tableHead: ['Aspek Legal / Layanan', 'Penjelasan Ketentuan', 'Tindakan Pelaku Usaha'],
    tableRows: [
      ['Status Simulasi Kredika', 'Estimasi independen & alat bantu pembukuan mandiri', 'Gunakan laporan PDF sebagai lampiran pengajuan ke bank'],
      ['Legalitas Identitas & Usaha', 'KTP/KK sesuai Dukcapil dan NIB/SKU aktif minimal 6 bulan', 'Centang progres berkas di Beranda Kredika'],
      ['Kepemilikan Data & Laporan', 'Seluruh catatan & PDF laporan adalah milik penuh pelaku usaha', 'Cantumkan data riil saat menandatangani surat laporan'],
      ['Kebijakan Dukungan Resmi', 'Komunikasi layanan hanya melalui email layanankredika@gmail.com', 'Hindari memberikan OTP/PIN perbankan kepada pihak mana pun'],
    ],
    relatedActionLabel: 'Cek Kelengkapan Berkas di Beranda',
    relatedTarget: 'beranda-berkas',
    fileName: 'Panduan_Hukum_dan_Ketentuan_Kredika_2026.pdf',
  },
  'kebijakan-privasi': {
    id: 'kebijakan-privasi',
    shortLabel: 'Kebijakan Privasi',
    docCode: 'KRD-PRV-2026/05',
    title: 'Kebijakan Privasi & Keamanan Data (2026)',
    subtitle: 'Komitmen perlindungan kerahasiaan data keuangan, profil pemilik, dan riwayat transaksi UMKM.',
    summary:
      'Kredika dirancang agar tetap bisa dipakai saat offline (Offline-Ready). Data omzet, margin keuntungan, daftar pelanggan, serta catatan utang-piutang tersimpan di perangkat Anda dan otomatis disalin ke akun Anda di server Kredika saat online.',
    sections: [
      {
        heading: '1. Penyimpanan di Perangkat & Akun Anda',
        body: 'Catatan transaksi yang Anda input saat online maupun offline disimpan lebih dulu di perangkat (LocalStorage & IndexedDB Outbox), lalu disalin ke akun Anda di server Kredika saat koneksi stabil sehingga dapat dibuka dari perangkat lain. Akses ke akun dilindungi kata sandi yang disimpan dalam bentuk terenkripsi satu arah (hash).',
      },
      {
        heading: '2. Tidak Ada Penjualan Data ke Pihak Ketiga',
        body: 'Kredika tidak memperjualbelikan atau membagikan rincian omzet, daftar pemasok, maupun nomor kontak pelanggan Anda kepada pihak ketiga mana pun tanpa tindakan ekspor manual dari Anda sendiri.',
      },
      {
        heading: '3. Kendali Penuh & Hak Hapus Data',
        body: 'Anda memegang kendali penuh untuk mengekspor data menjadi PDF/CSV kapan saja atau melakukan reset data periode maupun penghapusan akun langsung dari menu Profil dan Footer.',
      },
      {
        heading: '4. Pemuatan Font Eksternal (Google Fonts)',
        body: 'Untuk tampilan antarmuka yang konsisten, situs ini memuat jenis huruf Plus Jakarta Sans dan JetBrains Mono dari server Google Fonts (fonts.googleapis.com dan fonts.gstatic.com). Saat browser mengunduh berkas font tersebut, informasi teknis standar seperti alamat IP dapat diterima oleh Google sesuai kebijakan privasinya; tidak ada data keuangan, NIK, atau transaksi usaha Anda yang dikirim ke Google.',
      },
    ],
    tableTitle: 'Arsitektur Perlindungan Data Pengguna Kredika 2026',
    tableHead: ['Lapisan Data', 'Lokasi & Mekanisme', 'Hak Kontrol Pengguna'],
    tableRows: [
      ['Profil Pemilik & Lokasi Toko', 'Tersimpan di akun Anda dan di perangkat pengguna', 'Dapat diperbarui atau dihapus kapan saja'],
      ['Catatan Transaksi & Buku Kas', 'Perangkat (LocalStorage + Antrean Offline) dan salinan di akun', 'Otomatis tersinkron saat internet tersambung'],
      ['Daftar Utang & Piutang Mitra', 'Tersimpan di akun Anda per outlet usaha', 'Hanya diekspor bila pengguna klik Unduh PDF/CSV'],
      ['Font Tampilan (Google Fonts)', 'Dimuat dari server Google Fonts & di-cache oleh browser/PWA', 'Hanya berkas font; tidak mengirim data pembukuan'],
      ['Dukungan Teknis & Privasi', 'Layanan email resmi layanankredika@gmail.com', 'Bantuan penghapusan/pemulihan panduan pengguna'],
    ],
    relatedActionLabel: 'Kelola Catatan Transaksi',
    relatedTarget: 'transaksi',
    fileName: 'Kebijakan_Privasi_Data_Kredika_2026.pdf',
  },
  'panduan-kur-mikro': {
    id: 'panduan-kur-mikro',
    shortLabel: 'KUR Mikro 2026',
    docCode: 'KRD-KUR-2026/06',
    title: 'Panduan Lengkap Kredit Usaha Rakyat (KUR Super Mikro & Mikro) Tahun 2026',
    subtitle: 'Syarat terbaru, batas maksimal pinjaman (Super Mikro s.d. Rp 10 juta bunga 3%, Mikro s.d. Rp 100 juta bunga 6%–7%), dan langkah persiapan pembukuan agar lolos survei bank.',
    summary:
      'KUR Super Mikro & Mikro 2026 ditujukan bagi pelaku UMKM produktif dengan pembukuan arus kas yang rapi serta terpisah dari keuangan pribadi (KUR Mikro umumnya mensyaratkan usaha aktif minimal 6 bulan).',
    sections: [
      {
        heading: '1. Batas Pinjaman (Limit Kredit) & Bunga KUR 2026',
        body: 'Batas maksimal pinjaman KUR Super Mikro adalah Rp 10 juta (bunga 3% efektif/tahun) dan KUR Mikro di atas Rp 10 juta hingga Rp 100 juta tanpa agunan tambahan (KUR Kecil > Rp 100 juta s.d. Rp 500 juta memakai agunan tambahan). Sesuai Permenko Perekonomian No. 1 Tahun 2026, suku bunga efektif adalah 3% untuk KUR Super Mikro (<= Rp 10 juta), 6% untuk akad pertama dan sektor produksi, serta berjenjang 6%–7% (KUR Mikro maks. 2 akad) hingga 8%–9% (KUR Kecil > Rp 100 juta) untuk akad berulang di sektor perdagangan non-ekspor.',
      },
      {
        heading: '2. Kriteria Utama Penilaian Bank Penyalur',
        body: 'Analis bank menilai 3 hal utama: (a) riwayat omzet & laba bersih konsisten minimal 90 hari terakhir, (b) kewajaran HPP dan tidak adanya kredit macet di SLIK OJK, serta (c) kecukupan rasio DSCR >= 1,5x.',
      },
      {
        heading: '3. Langkah Persiapan Menggunakan Kredika',
        body: 'Catat pemasukan dan pengeluaran secara berurutan per bulan di menu Transaksi, tagih piutang mitra tepat waktu, uji batas pinjaman pada Simulasi KUR, lalu unduh Surat Laporan Rekapitulasi Toko sebagai lampiran survei.',
      },
    ],
    tableTitle: 'Checklist Kesiapan Pengajuan KUR Mikro 2026',
    tableHead: ['Persyaratan KUR Mikro 2026', 'Standar Minimum', 'Fitur Pendukung di Kredika'],
    tableRows: [
      ['Usia Usaha Aktif', 'Minimal 6 bulan berjalan produktif', 'Pencatatan periode 3-24 bulan berurutan'],
      ['Identitas & Legalitas', 'e-KTP, KK, dan NIB / SKU aktif', 'Ceklis Kelengkapan Berkas di Beranda'],
      ['Dokumen Keuangan', 'Rekap penjualan & laba bersih 90 hari', 'Surat Laporan Rekapitulasi PDF Resmi'],
      ['Kelayakan Angsuran', 'Bunga 3% (<=10 jt) / 6%–7% (Mikro), DSCR >= 1,5x', 'Simulasi Batas Pinjaman & Cicilan KUR'],
      ['Riwayat Utang Usaha', 'Pembayaran ke pemasok lancar & tercatat', 'Menu Utang & Piutang Usaha Terintegrasi'],
    ],
    relatedActionLabel: 'Hitung Simulasi KUR Mikro 2026',
    relatedTarget: 'kur',
    fileName: 'Panduan_Lengkap_KUR_Mikro_2026_Kredika.pdf',
  },
};

export const FOOTER_GUIDE_ORDER: FooterGuideTopicId[] = [
  'katalog-laporan',
  'simulasi-kur',
  'panduan-hpp',
  'panduan-hukum',
  'kebijakan-privasi',
  'panduan-kur-mikro',
];
