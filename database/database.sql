-- =====================================================================
-- Kredika UMKM - Skema Database MySQL / MariaDB
-- Untuk InfinityFree: import lewat phpMyAdmin (tab "Import").
-- JANGAN pakai CREATE DATABASE / USE di sini: di InfinityFree nama
-- database dibuat dari panel (contoh: if0_12345678_kredika) lalu
-- dipilih dulu di phpMyAdmin sebelum import.
-- Semua nominal Rupiah disimpan sebagai BIGINT (bilangan bulat).
-- Primary key komposit (user_id, id) karena ID dibuat di sisi klien
-- (mis. 'trx-1', 'piu-1') dan bisa sama antar pengguna.
-- =====================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ---------- Akun pemilik usaha ----------
CREATE TABLE IF NOT EXISTS users (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nik             CHAR(16)     NOT NULL,
  email           VARCHAR(150) NOT NULL,
  phone           VARCHAR(30)  NOT NULL,
  full_name       VARCHAR(150) NOT NULL,
  business_name   VARCHAR(200) NOT NULL,
  business_type   VARCHAR(100) NULL,
  business_address VARCHAR(300) NULL,
  city            VARCHAR(100) NULL,
  password_hash   VARCHAR(255) NOT NULL,          -- hasil password_hash() PHP (bcrypt)
  email_verified  TINYINT(1)   NOT NULL DEFAULT 0,
  data_version    INT UNSIGNED NOT NULL DEFAULT 1,
  created_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_nik (nik),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Token sesi login ----------
CREATE TABLE IF NOT EXISTS auth_tokens (
  token_hash  CHAR(64)     NOT NULL,              -- SHA-256 dari token (token asli hanya di browser)
  user_id     INT UNSIGNED NOT NULL,
  expires_at  DATETIME     NOT NULL,
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (token_hash),
  KEY idx_tokens_user (user_id),
  KEY idx_tokens_exp (expires_at),
  CONSTRAINT fk_tokens_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Outlet / toko ----------
CREATE TABLE IF NOT EXISTS outlets (
  user_id       INT UNSIGNED NOT NULL,
  id            VARCHAR(80)  NOT NULL,
  name          VARCHAR(200) NOT NULL,
  short_name    VARCHAR(60)  NOT NULL,
  address       VARCHAR(300) NULL,
  business_type VARCHAR(100) NULL,
  sort_order    INT          NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, id),
  CONSTRAINT fk_outlets_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Pengaturan periode pencatatan per outlet ----------
CREATE TABLE IF NOT EXISTS period_setups (
  user_id      INT UNSIGNED NOT NULL,
  outlet_id    VARCHAR(80)  NOT NULL,
  span         TINYINT UNSIGNED NOT NULL,         -- 1..24 bulan
  anchor_month CHAR(7)      NOT NULL,             -- YYYY-MM
  PRIMARY KEY (user_id, outlet_id),
  CONSTRAINT fk_period_outlet FOREIGN KEY (user_id, outlet_id) REFERENCES outlets(user_id, id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Transaksi ringkas (halaman Transaksi) ----------
CREATE TABLE IF NOT EXISTS transactions (
  user_id     INT UNSIGNED NOT NULL,
  id          VARCHAR(80)  NOT NULL,
  code        VARCHAR(40)  NOT NULL,
  date_label  VARCHAR(60)  NOT NULL,
  title       VARCHAR(200) NOT NULL,
  entity      VARCHAR(200) NOT NULL,
  outlet_id   VARCHAR(80)  NOT NULL,
  outlet_name VARCHAR(200) NOT NULL,
  type        ENUM('Pemasukan','Operasional','HPP','Data Aset') NOT NULL,
  amount      BIGINT       NOT NULL,
  status      ENUM('Berhasil','Lunas','Settled') NOT NULL DEFAULT 'Berhasil',
  sort_order  INT          NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, id),
  KEY idx_trx_outlet (user_id, outlet_id),
  CONSTRAINT fk_trx_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Buku bulanan per outlet ----------
CREATE TABLE IF NOT EXISTS monthly_books (
  user_id            INT UNSIGNED NOT NULL,
  outlet_id          VARCHAR(80)  NOT NULL,
  id                 VARCHAR(40)  NOT NULL,       -- YYYY-MM (atau legacy book-*)
  month_index_label  VARCHAR(40)  NOT NULL,
  month_title        VARCHAR(60)  NOT NULL,
  mode               ENUM('Sekaligus','Harian') NOT NULL,
  completeness_label VARCHAR(60)  NOT NULL,
  is_current_month   TINYINT(1)   NOT NULL DEFAULT 0,
  omzet              BIGINT       NOT NULL DEFAULT 0,
  hpp                BIGINT       NOT NULL DEFAULT 0,
  opex               BIGINT       NOT NULL DEFAULT 0,
  aset               BIGINT       NOT NULL DEFAULT 0,
  projected_omzet    BIGINT       NULL,
  projected_net      BIGINT       NULL,
  sort_order         INT          NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, outlet_id, id),
  CONSTRAINT fk_books_outlet FOREIGN KEY (user_id, outlet_id) REFERENCES outlets(user_id, id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Catatan harian dalam buku bulanan ----------
CREATE TABLE IF NOT EXISTS daily_entries (
  user_id     INT UNSIGNED NOT NULL,
  outlet_id   VARCHAR(80)  NOT NULL,
  book_id     VARCHAR(40)  NOT NULL,
  id          VARCHAR(80)  NOT NULL,
  entry_date  DATE         NOT NULL,
  category    ENUM('Pemasukan','Operasional','HPP','Data Aset') NOT NULL,
  amount      BIGINT       NOT NULL,
  note        VARCHAR(300) NOT NULL DEFAULT '',
  entry_outlet_id   VARCHAR(80)  NULL,
  entry_outlet_name VARCHAR(200) NULL,
  sort_order  INT          NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, outlet_id, book_id, id),
  KEY idx_daily_date (user_id, outlet_id, entry_date),
  CONSTRAINT fk_daily_book FOREIGN KEY (user_id, outlet_id, book_id)
    REFERENCES monthly_books(user_id, outlet_id, id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Piutang (tagihan ke pelanggan) ----------
CREATE TABLE IF NOT EXISTS piutang (
  user_id        INT UNSIGNED NOT NULL,
  id             VARCHAR(80)  NOT NULL,
  outlet_id      VARCHAR(80)  NULL,
  invoice_no     VARCHAR(60)  NOT NULL,
  initials       VARCHAR(8)   NOT NULL,
  customer_name  VARCHAR(200) NOT NULL,
  customer_type  VARCHAR(100) NOT NULL,
  description    VARCHAR(300) NOT NULL,
  whatsapp       VARCHAR(30)  NOT NULL,
  total_amount   BIGINT       NOT NULL,
  paid_amount    BIGINT       NOT NULL DEFAULT 0,
  issue_date     DATE         NOT NULL,
  due_date       DATE         NOT NULL,
  category       VARCHAR(120) NOT NULL,
  status         ENUM('priority','soon','active','paid') NOT NULL,
  sort_order     INT          NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, id),
  KEY idx_piutang_outlet (user_id, outlet_id),
  KEY idx_piutang_due (user_id, due_date),
  CONSTRAINT fk_piutang_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS piutang_receipts (
  user_id       INT UNSIGNED NOT NULL,
  id            VARCHAR(80)  NOT NULL,
  outlet_id     VARCHAR(80)  NULL,
  customer_name VARCHAR(200) NOT NULL,
  note          VARCHAR(300) NOT NULL,
  date_label    VARCHAR(60)  NOT NULL,
  pay_date      DATE         NULL,
  amount        BIGINT       NOT NULL,
  channel       VARCHAR(80)  NOT NULL,
  is_synced     TINYINT(1)   NOT NULL DEFAULT 0,  -- sudah dimasukkan ke Buku Kas
  sort_order    INT          NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, id),
  CONSTRAINT fk_rec_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Utang (kewajiban ke kreditur/pemasok) ----------
CREATE TABLE IF NOT EXISTS utang (
  user_id          INT UNSIGNED NOT NULL,
  id               VARCHAR(80)  NOT NULL,
  outlet_id        VARCHAR(80)  NULL,
  invoice_no       VARCHAR(60)  NOT NULL,
  creditor_name    VARCHAR(200) NOT NULL,
  creditor_type    VARCHAR(100) NOT NULL,
  description      VARCHAR(300) NOT NULL,
  category         ENUM('bahan-baku','sewa','mesin','kas') NOT NULL,
  total_amount     BIGINT       NOT NULL,
  paid_amount      BIGINT       NOT NULL DEFAULT 0,
  issue_date       DATE         NOT NULL,
  due_date         DATE         NOT NULL,
  status           ENUM('urgent','running','partial','paid') NOT NULL,
  installment_note VARCHAR(200) NULL,
  sort_order       INT          NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, id),
  KEY idx_utang_outlet (user_id, outlet_id),
  KEY idx_utang_due (user_id, due_date),
  CONSTRAINT fk_utang_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS utang_payments (
  user_id       INT UNSIGNED NOT NULL,
  id            VARCHAR(80)  NOT NULL,
  outlet_id     VARCHAR(80)  NULL,
  creditor_name VARCHAR(200) NOT NULL,
  channel_note  VARCHAR(200) NOT NULL,
  ref_code      VARCHAR(60)  NOT NULL,
  date_label    VARCHAR(60)  NOT NULL,
  pay_date      DATE         NULL,
  amount        BIGINT       NOT NULL,
  badge_text    VARCHAR(60)  NOT NULL,
  category      VARCHAR(20)  NULL,
  is_synced     TINYINT(1)   NOT NULL DEFAULT 0,
  sort_order    INT          NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, id),
  CONSTRAINT fk_utpay_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Status UI per pengguna (tanggal input terakhir, notifikasi terbaca) ----------
CREATE TABLE IF NOT EXISTS user_prefs (
  user_id            INT UNSIGNED NOT NULL,
  last_input_dates   JSON NULL,                   -- { outletId: 'YYYY-MM-DD' }
  seen_notifications JSON NULL,                   -- [ 'id::...' ]
  updated_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  CONSTRAINT fk_prefs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Pembatas percobaan login (anti brute-force) ----------
CREATE TABLE IF NOT EXISTS login_attempts (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  ip         VARCHAR(45)  NOT NULL,
  identifier VARCHAR(150) NOT NULL,
  created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_attempts (ip, identifier, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Kode reset kata sandi (dikirim lewat email) ----------
CREATE TABLE IF NOT EXISTS password_resets (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    INT UNSIGNED NOT NULL,
  code_hash  VARCHAR(255) NOT NULL,               -- hash kode 6 digit (kode asli hanya ada di email)
  attempts   TINYINT UNSIGNED NOT NULL DEFAULT 0, -- percobaan salah; max 5
  expires_at DATETIME     NOT NULL,
  created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_resets_user (user_id, created_at),
  CONSTRAINT fk_resets_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Pendaftaran menunggu verifikasi email ----------
CREATE TABLE IF NOT EXISTS pending_registrations (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nik              CHAR(16)     NOT NULL,
  email            VARCHAR(150) NOT NULL,
  phone            VARCHAR(30)  NOT NULL,
  full_name        VARCHAR(150) NOT NULL,
  business_name    VARCHAR(200) NOT NULL,
  business_type    VARCHAR(100) NULL,
  business_address VARCHAR(300) NULL,
  city             VARCHAR(100) NULL,
  password_hash    VARCHAR(255) NOT NULL,
  code_hash        VARCHAR(255) NOT NULL,
  attempts         TINYINT UNSIGNED NOT NULL DEFAULT 0,
  expires_at       DATETIME     NOT NULL,
  created_at       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_pending_email (email, created_at),
  KEY idx_pending_nik (nik),
  KEY idx_pending_exp (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
