-- Jalankan HANYA jika database.sql versi lama sudah pernah di-import sebelumnya.
-- Menambahkan verifikasi email pendaftaran, antrean pendaftaran sementara, dan versi sinkronisasi data.
-- Jalankan SEBELUM mengunggah api/index.php yang baru.

ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified TINYINT(1) NOT NULL DEFAULT 1 AFTER password_hash;
ALTER TABLE users ADD COLUMN IF NOT EXISTS data_version INT UNSIGNED NOT NULL DEFAULT 1 AFTER email_verified;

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
