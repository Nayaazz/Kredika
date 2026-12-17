-- Jalankan HANYA jika database.sql sudah pernah di-import sebelumnya.
-- Menyimpan tanggal pembayaran (YYYY-MM-DD) agar penerimaan piutang dan pembayaran utang
-- tetap masuk ke bulan yang benar setelah login ulang atau pindah perangkat.
-- Jalankan SEBELUM mengunggah api/index.php yang baru.
ALTER TABLE piutang_receipts ADD COLUMN IF NOT EXISTS pay_date DATE NULL AFTER date_label;
ALTER TABLE utang_payments   ADD COLUMN IF NOT EXISTS pay_date DATE NULL AFTER date_label;
ALTER TABLE utang_payments   ADD COLUMN IF NOT EXISTS category VARCHAR(20) NULL AFTER badge_text;
