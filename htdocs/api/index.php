<?php
declare(strict_types=1);

define('KREDIKA_INTERNAL', true);
$configCandidates = [
    dirname(__DIR__, 2) . '/kredika-config.php',
    dirname(__DIR__, 2) . '/config.php',
    __DIR__ . '/config.php',
];
$cfgPath = null;
foreach ($configCandidates as $candidate) {
    if (@is_file($candidate) && @is_readable($candidate)) {
        $cfgPath = $candidate;
        break;
    }
}
if ($cfgPath === null) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => 'Konfigurasi server belum dipasang.'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
$cfg = require $cfgPath;

$origin = $cfg['allowed_origin'] ?? '';
if ($origin !== '') {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Headers: Content-Type, X-Auth-Token');
    header('Access-Control-Allow-Methods: GET, POST, PUT, OPTIONS');
    header('Vary: Origin');
}
header('Content-Type: application/json; charset=utf-8');
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }

function out(int $code, array $data): never {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

try {
    $pdo = new PDO(
        "mysql:host={$cfg['db_host']};dbname={$cfg['db_name']};charset=utf8mb4",
        $cfg['db_user'], $cfg['db_pass'],
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
         PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
         PDO::ATTR_EMULATE_PREPARES => false]
    );
} catch (Throwable $e) {
    error_log('[Kredika API] DB connection error: ' . $e->getMessage());
    out(500, ['error' => 'Koneksi database gagal. Periksa config.php.']);
}

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$body = json_decode((string)file_get_contents('php://input'), true);
if (!is_array($body)) $body = [];

function str($v, int $max = 255): string { return mb_substr(trim((string)($v ?? '')), 0, $max); }
function money($v): int { return (int)round((float)($v ?? 0)); }
function dt($v): string {
    $s = substr((string)$v, 0, 10);
    return preg_match('/^\d{4}-\d{2}-\d{2}$/', $s) ? $s : date('Y-m-d');
}
function oid($v): ?string { $s = str($v, 80); return $s === '' ? null : $s; }

function issueToken(PDO $pdo, int $uid, int $days): string {
    $token = bin2hex(random_bytes(32));
    $pdo->prepare('DELETE FROM auth_tokens WHERE expires_at < NOW()')->execute();
    $pdo->prepare('INSERT INTO auth_tokens (token_hash, user_id, expires_at) VALUES (?,?,DATE_ADD(NOW(), INTERVAL ? DAY))')
        ->execute([hash('sha256', $token), $uid, $days]);
    return $token;
}

function requestAuthToken(): string {
    $t = $_SERVER['HTTP_X_AUTH_TOKEN'] ?? '';
    if ($t === '' && preg_match('/Bearer\s+(\S+)/', $_SERVER['HTTP_AUTHORIZATION'] ?? '', $m)) $t = $m[1];
    return trim((string)$t);
}

function authUser(PDO $pdo): int {
    $t = requestAuthToken();
    if ($t === '') out(401, ['error' => 'Belum login.']);
    $st = $pdo->prepare('SELECT user_id FROM auth_tokens WHERE token_hash = ? AND expires_at > NOW()');
    $st->execute([hash('sha256', $t)]);
    $uid = $st->fetchColumn();
    if (!$uid) out(401, ['error' => 'Sesi berakhir, silakan masuk lagi.']);
    return (int)$uid;
}

function pruneOldLoginAttempts(PDO $pdo): void {
    try {
        $pdo->exec('DELETE FROM login_attempts WHERE created_at < DATE_SUB(NOW(), INTERVAL 1 DAY)');
    } catch (Throwable $e) {
        error_log('[Kredika API] Prune login_attempts error: ' . $e->getMessage());
    }
}

function requireEnum($val, array $allowed, string $fieldLabel): string {
    $s = trim((string)($val ?? ''));
    if (!in_array($s, $allowed, true)) {
        out(422, ['error' => "Nilai $fieldLabel tidak valid."]);
    }
    return $s;
}


function sendMail(array $cfg, string $to, string $subject, string $html, string $text): bool {
    $m = $cfg['mail'] ?? [];
    $provider = $m['provider'] ?? '';
    if ($provider === 'file_test') { // hanya untuk uji lokal, jangan dipakai di hosting
        $logPath = rtrim(sys_get_temp_dir(), '/\\') . DIRECTORY_SEPARATOR . 'kredika_mail_test.log';
        return file_put_contents($logPath, "TO: $to\nSUBJECT: $subject\n$text\n---\n", FILE_APPEND) !== false;
    }
    if ($provider !== 'brevo' || empty($m['api_key']) || empty($m['sender_email']) || str_starts_with((string)$m['api_key'], 'ISI_')) return false;
    $ch = curl_init('https://api.brevo.com/v3/smtp/email');
    curl_setopt_array($ch, [
        CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15,
        CURLOPT_HTTPHEADER => ['accept: application/json', 'content-type: application/json', 'api-key: ' . $m['api_key']],
        CURLOPT_POSTFIELDS => json_encode([
            'sender' => ['email' => $m['sender_email'], 'name' => $m['sender_name'] ?? 'Kredika'],
            'to' => [['email' => $to]],
            'subject' => $subject, 'htmlContent' => $html, 'textContent' => $text,
        ], JSON_UNESCAPED_UNICODE),
    ]);
    $res = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    return $res !== false && $code >= 200 && $code < 300;
}

function isValidNik(string $nik): bool {
    if (!preg_match('/^\d{16}$/', $nik)) return false;
    if (preg_match('/^(\d)\1{15}$/', $nik)) return false;
    if (in_array($nik, ['0123456789012345', '1234567890123456', '9876543210987654'], true)) return false;
    $prov = (int)substr($nik, 0, 2);
    $kab  = (int)substr($nik, 2, 2);
    $kec  = (int)substr($nik, 4, 2);
    $day  = (int)substr($nik, 6, 2);
    $mon  = (int)substr($nik, 8, 2);
    $seq  = (int)substr($nik, 12, 4);
    if ($prov < 11 || $prov > 96) return false;
    if ($kab < 1 || $kec < 1) return false;
    if ($day > 40) $day -= 40; // kode tanggal lahir perempuan (+40)
    if ($day < 1 || $day > 31) return false;
    if ($mon < 1 || $mon > 12) return false;
    if ($seq < 1) return false;
    return true;
}

function sendVerificationEmail(array $cfg, string $email, string $fullName, string $code): bool {
    $safeName = htmlspecialchars($fullName, ENT_QUOTES, 'UTF-8');
    return sendMail(
        $cfg,
        $email,
        'Kode verifikasi pendaftaran Kredika',
        "<p>Halo $safeName,</p><p>Terima kasih telah mendaftar di Kredika. Masukkan kode verifikasi berikut untuk mengaktifkan akun Anda:</p>"
        . "<p style=\"font-size:28px;font-weight:bold;letter-spacing:6px\">$code</p>"
        . "<p>Kode berlaku 15 menit. Jika Anda tidak merasa mendaftar di Kredika, abaikan email ini.</p>",
        "Halo $fullName,\nKode verifikasi pendaftaran Kredika: $code\nBerlaku 15 menit. Abaikan email ini jika Anda tidak merasa mendaftar."
    );
}

function profileOf(array $u): array {
    return [
        'fullName' => $u['full_name'], 'nik' => $u['nik'], 'businessName' => $u['business_name'],
        'businessType' => $u['business_type'] ?? '', 'email' => $u['email'], 'phone' => $u['phone'],
        'city' => $u['city'] ?? '', 'businessAddress' => $u['business_address'] ?? '',
    ];
}

/* ------------------------------ REGISTER ------------------------------ */
if ($action === 'register' && $method === 'POST') {
    $nik = preg_replace('/\D/', '', (string)($body['nik'] ?? ''));
    $email = strtolower(str($body['email'] ?? '', 150));
    $pass = (string)($body['password'] ?? '');
    $name = str($body['fullName'] ?? '', 150);
    $biz = str($body['businessName'] ?? '', 200);
    $phone = str($body['phone'] ?? '', 30);
    $bizType = str($body['businessType'] ?? '', 100);
    $bizAddr = str($body['businessAddress'] ?? '', 300);
    $city = str($body['city'] ?? '', 100);

    if (!isValidNik($nik)) out(422, ['error' => 'Format NIK tidak valid. Pastikan 16 digit e-KTP benar (bukan angka berulang/nol semua).']);
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) out(422, ['error' => 'Alamat email tidak valid.']);
    if (strlen($pass) < 6) out(422, ['error' => 'Kata sandi minimal 6 karakter.']);
    if ($name === '' || $biz === '') out(422, ['error' => 'Nama pemilik dan nama usaha wajib diisi.']);
    if (strlen(preg_replace('/\D/', '', $phone)) < 8) out(422, ['error' => 'Nomor telepon wajib diisi minimal 8 digit.']);

    $dup = $pdo->prepare('SELECT 1 FROM users WHERE nik = ? OR email = ?');
    $dup->execute([$nik, $email]);
    if ($dup->fetchColumn()) out(409, ['error' => 'NIK atau email sudah terdaftar.']);

    $ip = substr($_SERVER['REMOTE_ADDR'] ?? '0', 0, 45);
    pruneOldLoginAttempts($pdo);
    $c = $pdo->prepare("SELECT COUNT(*) FROM login_attempts WHERE ip = ? AND identifier = 'register' AND created_at > DATE_SUB(NOW(), INTERVAL 1 HOUR)");
    $c->execute([$ip]);
    if ((int)$c->fetchColumn() >= 10) out(429, ['error' => 'Terlalu banyak percobaan pendaftaran. Coba lagi 1 jam lagi.']);
    $pdo->prepare("INSERT INTO login_attempts (ip, identifier) VALUES (?, 'register')")->execute([$ip]);

    $pdo->prepare('DELETE FROM pending_registrations WHERE expires_at < NOW()')->execute();

    $recent = $pdo->prepare('SELECT 1 FROM pending_registrations WHERE email = ? AND created_at > DATE_SUB(NOW(), INTERVAL 60 SECOND)');
    $recent->execute([$email]);
    if ($recent->fetchColumn()) out(429, ['error' => 'Tunggu 1 menit sebelum meminta kode verifikasi lagi.']);

    $code = (string)random_int(100000, 999999);
    $pdo->prepare('DELETE FROM pending_registrations WHERE email = ?')->execute([$email]);
    $pdo->prepare('INSERT INTO pending_registrations (nik,email,phone,full_name,business_name,business_type,business_address,city,password_hash,code_hash,expires_at) VALUES (?,?,?,?,?,?,?,?,?,?,DATE_ADD(NOW(), INTERVAL 15 MINUTE))')
        ->execute([$nik, $email, $phone, $name, $biz, $bizType, $bizAddr, $city, password_hash($pass, PASSWORD_DEFAULT), password_hash($code, PASSWORD_DEFAULT)]);
    $pendingId = (int)$pdo->lastInsertId();

    $ok = sendVerificationEmail($cfg, $email, $name, $code);
    if (!$ok) {
        $pdo->prepare('DELETE FROM pending_registrations WHERE id = ?')->execute([$pendingId]);
        out(500, ['error' => 'Gagal mengirim email verifikasi. Periksa alamat email Anda atau hubungi admin.']);
    }
    out(200, ['ok' => true, 'needsVerification' => true, 'email' => $email, 'message' => 'Kode verifikasi 6 digit sudah dikirim ke email Anda. Berlaku 15 menit.']);
}

/* ------------------------- REGISTER: kirim ulang ---------------------- */
if ($action === 'register-resend' && $method === 'POST') {
    $email = strtolower(str($body['email'] ?? '', 150));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) out(422, ['error' => 'Masukkan alamat email yang valid.']);

    $ip = substr($_SERVER['REMOTE_ADDR'] ?? '0', 0, 45);
    pruneOldLoginAttempts($pdo);
    $c = $pdo->prepare("SELECT COUNT(*) FROM login_attempts WHERE ip = ? AND identifier = 'register' AND created_at > DATE_SUB(NOW(), INTERVAL 1 HOUR)");
    $c->execute([$ip]);
    if ((int)$c->fetchColumn() >= 10) out(429, ['error' => 'Terlalu banyak permintaan kode. Coba lagi 1 jam lagi.']);

    $st = $pdo->prepare('SELECT * FROM pending_registrations WHERE email = ? AND expires_at > NOW() ORDER BY id DESC LIMIT 1');
    $st->execute([$email]);
    $row = $st->fetch();
    if (!$row) out(404, ['error' => 'Data pendaftaran tidak ditemukan atau sudah kedaluwarsa. Silakan isi form daftar ulang.']);

    $recent = $pdo->prepare('SELECT 1 FROM pending_registrations WHERE id = ? AND created_at > DATE_SUB(NOW(), INTERVAL 60 SECOND)');
    $recent->execute([$row['id']]);
    if ($recent->fetchColumn()) out(429, ['error' => 'Tunggu 1 menit sebelum meminta kode ulang.']);

    $pdo->prepare("INSERT INTO login_attempts (ip, identifier) VALUES (?, 'register')")->execute([$ip]);
    $code = (string)random_int(100000, 999999);
    $pdo->prepare('UPDATE pending_registrations SET code_hash = ?, attempts = 0, created_at = NOW(), expires_at = DATE_ADD(NOW(), INTERVAL 15 MINUTE) WHERE id = ?')
        ->execute([password_hash($code, PASSWORD_DEFAULT), $row['id']]);

    if (!sendVerificationEmail($cfg, $email, $row['full_name'], $code)) {
        out(500, ['error' => 'Gagal mengirim ulang email verifikasi. Hubungi admin.']);
    }
    out(200, ['ok' => true, 'message' => 'Kode verifikasi baru telah dikirim ke email Anda.']);
}

/* ------------------------- REGISTER: verifikasi ----------------------- */
if ($action === 'register-verify' && $method === 'POST') {
    $email = strtolower(str($body['email'] ?? '', 150));
    $code = preg_replace('/\D/', '', (string)($body['code'] ?? ''));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) out(422, ['error' => 'Alamat email tidak valid.']);
    if (strlen($code) !== 6) out(422, ['error' => 'Kode verifikasi harus 6 digit angka.']);

    $st = $pdo->prepare('SELECT * FROM pending_registrations WHERE email = ? AND expires_at > NOW() ORDER BY id DESC LIMIT 1');
    $st->execute([$email]);
    $row = $st->fetch();
    $bad = ['error' => 'Kode verifikasi salah atau sudah kedaluwarsa. Minta kode baru atau daftar ulang.'];
    if (!$row || (int)$row['attempts'] >= 5) out(400, $bad);

    if (!password_verify($code, $row['code_hash'])) {
        $pdo->prepare('UPDATE pending_registrations SET attempts = attempts + 1 WHERE id = ?')->execute([$row['id']]);
        out(400, $bad);
    }

    $pdo->beginTransaction();
    try {
        $dup = $pdo->prepare('SELECT 1 FROM users WHERE nik = ? OR email = ? FOR UPDATE');
        $dup->execute([$row['nik'], $row['email']]);
        if ($dup->fetchColumn()) {
            $pdo->rollBack();
            $pdo->prepare('DELETE FROM pending_registrations WHERE id = ?')->execute([$row['id']]);
            out(409, ['error' => 'NIK atau email sudah terdaftar pada akun lain.']);
        }
        $pdo->prepare('INSERT INTO users (nik,email,phone,full_name,business_name,business_type,business_address,city,password_hash,email_verified,data_version) VALUES (?,?,?,?,?,?,?,?,?,1,1)')
            ->execute([$row['nik'], $row['email'], $row['phone'], $row['full_name'], $row['business_name'],
                       $row['business_type'], $row['business_address'], $row['city'], $row['password_hash']]);
        $uid = (int)$pdo->lastInsertId();
        $pdo->prepare('DELETE FROM pending_registrations WHERE email = ? OR nik = ?')->execute([$row['email'], $row['nik']]);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        error_log('[Kredika API] Register verify error: ' . $e->getMessage());
        out(500, ['error' => 'Gagal menyelesaikan pendaftaran. Silakan coba lagi.']);
    }
    out(201, ['ok' => true, 'verified' => true, 'userId' => $uid, 'message' => 'Email terverifikasi! Akun Anda siap digunakan.']);
}

/* ------------------------------- LOGIN -------------------------------- */
if ($action === 'login' && $method === 'POST') {
    $id = strtolower(str($body['identifier'] ?? '', 150)); // email, NIK, atau nomor HP
    $pass = (string)($body['password'] ?? '');
    $ip = substr($_SERVER['REMOTE_ADDR'] ?? '0', 0, 45);
    if ($id === '' || $pass === '') out(422, ['error' => 'Isi email/nomor HP dan kata sandi.']);

    pruneOldLoginAttempts($pdo);

    // 0812..., 62812..., +62 812-... dan 812... dianggap nomor yang sama
    $digits = preg_replace('/\D/', '', $id);
    $core = preg_replace('/^(62|0)+/', '', $digits);
    $byPhone = strpos($id, '@') === false && strlen($core) >= 7;
    $rateKey = strpos($id, '@') !== false ? $id : ($byPhone ? 'phone:' . $core : ($digits !== '' ? $digits : $id));

    $c = $pdo->prepare('SELECT COUNT(*) FROM login_attempts WHERE ip = ? AND identifier = ? AND created_at > DATE_SUB(NOW(), INTERVAL 15 MINUTE)');
    $c->execute([$ip, $rateKey]);
    if ((int)$c->fetchColumn() >= 8) out(429, ['error' => 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.']);

    $g = $pdo->prepare("SELECT COUNT(*) FROM login_attempts WHERE ip = ? AND identifier NOT IN ('register','reset') AND created_at > DATE_SUB(NOW(), INTERVAL 15 MINUTE)");
    $g->execute([$ip]);
    if ((int)$g->fetchColumn() >= 30) out(429, ['error' => 'Terlalu banyak percobaan login dari jaringan ini. Coba lagi 15 menit lagi.']);

    $phones = $byPhone ? ['0' . $core, '62' . $core, '620' . $core, $core] : ['-', '-', '-', '-'];
    $st = $pdo->prepare("SELECT * FROM users WHERE email = ? OR nik = ?
        OR REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(phone,'-',''),' ',''),'+',''),'(',''),')',''),'.','') IN (?,?,?,?) LIMIT 5");
    $st->execute([$id, $digits, ...$phones]);
    $u = null;
    // Nomor HP tidak unik: cari akun yang kata sandinya cocok
    foreach ($st->fetchAll() as $row) {
        if (password_verify($pass, $row['password_hash'])) { $u = $row; break; }
    }
    if (!$u) {
        $pdo->prepare('INSERT INTO login_attempts (ip, identifier) VALUES (?,?)')->execute([$ip, $rateKey]);
        out(401, ['error' => 'Email/NIK atau kata sandi salah.']);
    }
    if (array_key_exists('email_verified', $u) && !(int)$u['email_verified']) {
        out(403, ['error' => 'Email akun ini belum diverifikasi. Silakan selesaikan verifikasi email terlebih dahulu.']);
    }
    $pdo->prepare('DELETE FROM login_attempts WHERE ip = ? AND identifier = ?')->execute([$ip, $rateKey]);
    out(200, ['token' => issueToken($pdo, (int)$u['id'], (int)$cfg['token_days']), 'profile' => profileOf($u)]);
}


/* ------------------- RESET KATA SANDI: minta kode ------------------- */
if ($action === 'reset-request' && $method === 'POST') {
    $email = strtolower(str($body['email'] ?? '', 150));
    $generic = ['ok' => true, 'message' => 'Jika email terdaftar, kode verifikasi sudah dikirim. Periksa juga folder spam.'];
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) out(422, ['error' => 'Masukkan alamat email yang valid.']);

    $ip = substr($_SERVER['REMOTE_ADDR'] ?? '0', 0, 45);
    $c = $pdo->prepare("SELECT COUNT(*) FROM login_attempts WHERE ip = ? AND identifier = 'reset' AND created_at > DATE_SUB(NOW(), INTERVAL 1 HOUR)");
    $c->execute([$ip]);
    if ((int)$c->fetchColumn() >= 5) out(429, ['error' => 'Terlalu banyak permintaan. Coba lagi satu jam lagi.']);
    $pdo->prepare("INSERT INTO login_attempts (ip, identifier) VALUES (?, 'reset')")->execute([$ip]);

    $st = $pdo->prepare('SELECT id, full_name FROM users WHERE email = ?');
    $st->execute([$email]);
    $u = $st->fetch();
    if (!$u) out(200, $generic); // jangan bocorkan apakah email terdaftar

    $recent = $pdo->prepare('SELECT 1 FROM password_resets WHERE user_id = ? AND created_at > DATE_SUB(NOW(), INTERVAL 60 SECOND)');
    $recent->execute([$u['id']]);
    if ($recent->fetchColumn()) out(429, ['error' => 'Tunggu 1 menit sebelum meminta kode lagi.']);

    $code = (string)random_int(100000, 999999);
    $pdo->prepare('DELETE FROM password_resets WHERE user_id = ?')->execute([$u['id']]);
    $pdo->prepare('INSERT INTO password_resets (user_id, code_hash, expires_at) VALUES (?,?,DATE_ADD(NOW(), INTERVAL 15 MINUTE))')
        ->execute([$u['id'], password_hash($code, PASSWORD_DEFAULT)]);

    $name = htmlspecialchars($u['full_name'], ENT_QUOTES, 'UTF-8');
    $ok = sendMail($cfg, $email, 'Kode reset kata sandi Kredika',
        "<p>Halo $name,</p><p>Kode verifikasi reset kata sandi Kredika Anda:</p>"
        . "<p style=\"font-size:28px;font-weight:bold;letter-spacing:6px\">$code</p>"
        . "<p>Kode berlaku 15 menit. Jika Anda tidak meminta reset, abaikan email ini; kata sandi Anda tidak berubah.</p>",
        "Halo {$u['full_name']},\nKode reset kata sandi Kredika: $code\nBerlaku 15 menit. Abaikan email ini jika Anda tidak memintanya.");
    if (!$ok) {
        $pdo->prepare('DELETE FROM password_resets WHERE user_id = ?')->execute([$u['id']]);
        out(500, ['error' => 'Gagal mengirim email. Hubungi admin.']);
    }
    out(200, $generic);
}

/* ------------------- RESET KATA SANDI: konfirmasi ------------------- */
if ($action === 'reset-confirm' && $method === 'POST') {
    $email = strtolower(str($body['email'] ?? '', 150));
    $code = preg_replace('/\D/', '', (string)($body['code'] ?? ''));
    $new = (string)($body['newPassword'] ?? '');
    if (strlen($new) < 6) out(422, ['error' => 'Kata sandi baru minimal 6 karakter.']);

    $st = $pdo->prepare('SELECT u.id AS uid, r.id AS rid, r.code_hash, r.attempts FROM users u JOIN password_resets r ON r.user_id = u.id WHERE u.email = ? AND r.expires_at > NOW() ORDER BY r.id DESC LIMIT 1');
    $st->execute([$email]);
    $r = $st->fetch();
    $bad = ['error' => 'Kode salah atau sudah kedaluwarsa. Minta kode baru.'];
    if (!$r || (int)$r['attempts'] >= 5) out(400, $bad);
    if (!password_verify($code, $r['code_hash'])) {
        $pdo->prepare('UPDATE password_resets SET attempts = attempts + 1 WHERE id = ?')->execute([$r['rid']]);
        out(400, $bad);
    }
    $pdo->beginTransaction();
    $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?')->execute([password_hash($new, PASSWORD_DEFAULT), $r['uid']]);
    $pdo->prepare('DELETE FROM password_resets WHERE user_id = ?')->execute([$r['uid']]);
    $pdo->prepare('DELETE FROM auth_tokens WHERE user_id = ?')->execute([$r['uid']]); // keluarkan semua sesi lama
    $pdo->commit();
    out(200, ['ok' => true]);
}

/* ------------------------------- LOGOUT ------------------------------- */
if ($action === 'logout' && $method === 'POST') {
    $t = requestAuthToken();
    if ($t !== '') $pdo->prepare('DELETE FROM auth_tokens WHERE token_hash = ?')->execute([hash('sha256', $t)]);
    out(200, ['ok' => true]);
}

/* ------------------------- UBAH KATA SANDI ---------------------------- */
if ($action === 'change-password' && $method === 'POST') {
    $uid = authUser($pdo);
    $current = (string)($body['currentPassword'] ?? '');
    $new = (string)($body['newPassword'] ?? '');
    if ($current === '') out(422, ['error' => 'Kata sandi saat ini wajib diisi.']);
    if (strlen($new) < 6) out(422, ['error' => 'Kata sandi baru minimal 6 karakter.']);

    $st = $pdo->prepare('SELECT password_hash FROM users WHERE id = ?');
    $st->execute([$uid]);
    $hash = (string)$st->fetchColumn();
    if ($hash === '' || !password_verify($current, $hash)) {
        out(401, ['error' => 'Kata sandi saat ini tidak sesuai.']);
    }

    $currentTokenHash = hash('sha256', requestAuthToken());
    $pdo->beginTransaction();
    try {
        $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?')->execute([password_hash($new, PASSWORD_DEFAULT), $uid]);
        $pdo->prepare('DELETE FROM auth_tokens WHERE user_id = ? AND token_hash <> ?')->execute([$uid, $currentTokenHash]);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        error_log('[Kredika API] Change password error: ' . $e->getMessage());
        out(500, ['error' => 'Gagal memperbarui kata sandi.']);
    }
    out(200, ['ok' => true]);
}

/* ------------------------- HAPUS AKUN PERMANEN ------------------------ */
if ($action === 'delete-account' && $method === 'POST') {
    $uid = authUser($pdo);
    $pass = (string)($body['password'] ?? '');
    if ($pass === '') out(422, ['error' => 'Kata sandi wajib diisi untuk menghapus akun.']);

    $st = $pdo->prepare('SELECT nik, email, password_hash FROM users WHERE id = ?');
    $st->execute([$uid]);
    $u = $st->fetch();
    if (!$u || !password_verify($pass, $u['password_hash'])) {
        out(401, ['error' => 'Kata sandi tidak sesuai. Akun tidak dihapus.']);
    }

    $pdo->beginTransaction();
    try {
        $pdo->prepare('DELETE FROM pending_registrations WHERE email = ? OR nik = ?')->execute([$u['email'], $u['nik']]);
        $pdo->prepare('DELETE FROM users WHERE id = ?')->execute([$uid]);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        error_log('[Kredika API] Delete account error: ' . $e->getMessage());
        out(500, ['error' => 'Gagal menghapus akun. Silakan coba lagi.']);
    }
    out(200, ['ok' => true]);
}

/* ---------------------- PULL: ambil seluruh data ---------------------- */
if ($action === 'state' && $method === 'GET') {
    $uid = authUser($pdo);
    $q = function (string $sql) use ($pdo, $uid): array {
        $s = $pdo->prepare($sql); $s->execute([$uid]); return $s->fetchAll();
    };
    $u = $q('SELECT * FROM users WHERE id = ?')[0];

    $outlets = array_map(fn($r) => ['id' => $r['id'], 'name' => $r['name'], 'shortName' => $r['short_name'],
        'address' => $r['address'] ?? '', 'businessType' => $r['business_type'] ?? ''],
        $q('SELECT * FROM outlets WHERE user_id = ? ORDER BY sort_order, id'));

    $transactions = array_map(fn($r) => ['id' => $r['id'], 'code' => $r['code'], 'dateLabel' => $r['date_label'],
        'title' => $r['title'], 'entity' => $r['entity'], 'outletId' => $r['outlet_id'], 'outletName' => $r['outlet_name'],
        'type' => $r['type'], 'amount' => (int)$r['amount'], 'status' => $r['status']],
        $q('SELECT * FROM transactions WHERE user_id = ? ORDER BY sort_order'));

    $entries = [];
    foreach ($q('SELECT * FROM daily_entries WHERE user_id = ? ORDER BY sort_order') as $r) {
        $e = ['id' => $r['id'], 'date' => $r['entry_date'], 'category' => $r['category'],
              'amount' => (int)$r['amount'], 'note' => $r['note']];
        if ($r['entry_outlet_id'] !== null) $e['outletId'] = $r['entry_outlet_id'];
        if ($r['entry_outlet_name'] !== null) $e['outletName'] = $r['entry_outlet_name'];
        $entries[$r['outlet_id']][$r['book_id']][] = $e;
    }
    $books = [];
    foreach ($outlets as $o) $books[$o['id']] = [];
    foreach ($q('SELECT * FROM monthly_books WHERE user_id = ? ORDER BY outlet_id, sort_order') as $r) {
        $b = ['id' => $r['id'], 'monthIndexLabel' => $r['month_index_label'], 'monthTitle' => $r['month_title'],
              'mode' => $r['mode'], 'completenessLabel' => $r['completeness_label'],
              'omzet' => (int)$r['omzet'], 'hpp' => (int)$r['hpp'], 'opex' => (int)$r['opex'], 'aset' => (int)$r['aset'],
              'dailyEntries' => $entries[$r['outlet_id']][$r['id']] ?? []];
        if ($r['is_current_month']) $b['isCurrentMonth'] = true;
        if ($r['projected_omzet'] !== null) $b['projectedOmzet'] = (int)$r['projected_omzet'];
        if ($r['projected_net'] !== null) $b['projectedNet'] = (int)$r['projected_net'];
        $books[$r['outlet_id']][] = $b;
    }
    $periods = [];
    foreach ($q('SELECT * FROM period_setups WHERE user_id = ?') as $r) {
        $periods[$r['outlet_id']] = ['span' => (int)$r['span'], 'anchorMonth' => $r['anchor_month']];
    }
    $piutang = array_map(function ($r) {
        $due = (int)floor((strtotime($r['due_date']) - strtotime(date('Y-m-d'))) / 86400);
        return ['id' => $r['id'], 'outletId' => $r['outlet_id'], 'invoiceNo' => $r['invoice_no'], 'initials' => $r['initials'],
            'customerName' => $r['customer_name'], 'customerType' => $r['customer_type'], 'description' => $r['description'],
            'whatsapp' => $r['whatsapp'], 'totalAmount' => (int)$r['total_amount'], 'paidAmount' => (int)$r['paid_amount'],
            'issueDate' => $r['issue_date'], 'dueDate' => $r['due_date'], 'dueDaysRemaining' => $due,
            'category' => $r['category'], 'status' => $r['status']];
    }, $q('SELECT * FROM piutang WHERE user_id = ? ORDER BY sort_order'));
    $pRec = $q('SELECT * FROM piutang_receipts WHERE user_id = ? ORDER BY sort_order');
    $utang = array_map(function ($r) {
        $due = (int)floor((strtotime($r['due_date']) - strtotime(date('Y-m-d'))) / 86400);
        $x = ['id' => $r['id'], 'outletId' => $r['outlet_id'], 'invoiceNo' => $r['invoice_no'], 'creditorName' => $r['creditor_name'],
            'creditorType' => $r['creditor_type'], 'description' => $r['description'], 'category' => $r['category'],
            'totalAmount' => (int)$r['total_amount'], 'paidAmount' => (int)$r['paid_amount'], 'issueDate' => $r['issue_date'],
            'dueDate' => $r['due_date'], 'dueDaysRemaining' => $due, 'status' => $r['status']];
        if ($r['installment_note'] !== null) $x['installmentNote'] = $r['installment_note'];
        return $x;
    }, $q('SELECT * FROM utang WHERE user_id = ? ORDER BY sort_order'));
    $uPay = $q('SELECT * FROM utang_payments WHERE user_id = ? ORDER BY sort_order');
    $prefs = ($q('SELECT * FROM user_prefs WHERE user_id = ?')[0] ?? null);

    out(200, ['version' => (int)($u['data_version'] ?? 1), 'state' => [
        'userProfile' => profileOf($u),
        'outlets' => $outlets, 'transactions' => $transactions, 'booksByOutlet' => (object)$books,
        'periodSetupByOutlet' => (object)$periods, 'piutangList' => $piutang,
        'piutangReceipts' => array_map(fn($r) => ['id' => $r['id'], 'outletId' => $r['outlet_id'], 'customerName' => $r['customer_name'],
            'note' => $r['note'], 'dateLabel' => $r['date_label'], 'dateIso' => $r['pay_date'] ?? null, 'amount' => (int)$r['amount'], 'channel' => $r['channel']], $pRec),
        'syncedPiutangReceiptIds' => array_values(array_map(fn($r) => $r['id'], array_filter($pRec, fn($r) => $r['is_synced']))),
        'utangList' => $utang,
        'utangPayments' => array_map(fn($r) => ['id' => $r['id'], 'outletId' => $r['outlet_id'], 'creditorName' => $r['creditor_name'],
            'channelNote' => $r['channel_note'], 'refCode' => $r['ref_code'], 'dateLabel' => $r['date_label'], 'dateIso' => $r['pay_date'] ?? null,
            'amount' => (int)$r['amount'], 'badgeText' => $r['badge_text'], 'category' => $r['category'] ?? null], $uPay),
        'syncedUtangPaymentIds' => array_values(array_map(fn($r) => $r['id'], array_filter($uPay, fn($r) => $r['is_synced']))),
        'lastInputDateByOutlet' => $prefs && $prefs['last_input_dates'] ? json_decode($prefs['last_input_dates'], true) : (object)[],
        'seenNotificationIds' => $prefs && $prefs['seen_notifications'] ? json_decode($prefs['seen_notifications'], true) : [],
    ]]);
}

/* ------------------- PUSH: simpan seluruh data (dengan cek versi) ------------------- */
if ($action === 'state' && $method === 'PUT') {
    $uid = authUser($pdo);
    $s = $body['state'] ?? null;
    if (!is_array($s)) out(422, ['error' => 'Body harus berisi "state".']);
    $outletsIn = $s['outlets'] ?? null;
    if (!is_array($outletsIn) || count($outletsIn) === 0) {
        out(422, ['error' => 'Minimal harus ada 1 toko/outlet.']);
    }
    if (count($outletsIn) > 50) out(422, ['error' => 'Jumlah outlet melebihi batas maksimum (50).']);
    $trxIn = $s['transactions'] ?? [];
    $piutangIn = $s['piutangList'] ?? [];
    $piutangRecIn = $s['piutangReceipts'] ?? [];
    $utangIn = $s['utangList'] ?? [];
    $utangPayIn = $s['utangPayments'] ?? [];
    $booksIn = $s['booksByOutlet'] ?? [];
    if (!is_array($trxIn) || !is_array($piutangIn) || !is_array($piutangRecIn) || !is_array($utangIn) || !is_array($utangPayIn) || !is_array($booksIn)) {
        out(422, ['error' => 'Format data state tidak valid.']);
    }
    if (count($trxIn) > 10000) out(422, ['error' => 'Jumlah transaksi melebihi batas maksimum.']);
    if (count($piutangIn) > 5000 || count($piutangRecIn) > 10000) {
        out(422, ['error' => 'Jumlah data piutang melebihi batas maksimum.']);
    }
    if (count($utangIn) > 5000 || count($utangPayIn) > 10000) {
        out(422, ['error' => 'Jumlah data utang melebihi batas maksimum.']);
    }

    // Validasi nilai enum & profil wajib sebelum transaksi agar error klien selalu mengembalikan 422
    $allowedCats = ['Pemasukan', 'Operasional', 'HPP', 'Data Aset'];
    $allowedTrxStatuses = ['Berhasil', 'Lunas', 'Settled'];
    $allowedPiutangStatuses = ['priority', 'soon', 'active', 'paid'];
    $allowedUtangCats = ['bahan-baku', 'sewa', 'mesin', 'kas'];
    $allowedUtangStatuses = ['urgent', 'running', 'partial', 'paid'];

    foreach ($outletsIn as $o) {
        if (!is_array($o) || str($o['id'] ?? '', 80) === '' || str($o['name'] ?? '', 200) === '') {
            out(422, ['error' => 'Setiap outlet wajib memiliki ID dan nama.']);
        }
    }
    $entryTotal = 0;
    foreach ($booksIn as $list) {
        if (!is_array($list)) out(422, ['error' => 'Format booksByOutlet tidak valid.']);
        foreach ($list as $b) {
            if (!is_array($b) || str($b['id'] ?? '', 40) === '') out(422, ['error' => 'Format buku bulanan tidak valid.']);
            $entriesList = $b['dailyEntries'] ?? [];
            if (!is_array($entriesList)) out(422, ['error' => 'Format dailyEntries tidak valid.']);
            foreach ($entriesList as $e) {
                $entryTotal++;
                if ($entryTotal > 15000) out(422, ['error' => 'Jumlah catatan harian melebihi batas maksimum.']);
                if (!is_array($e) || str($e['id'] ?? '', 80) === '') out(422, ['error' => 'Format catatan harian tidak valid.']);
                requireEnum($e['category'] ?? '', $allowedCats, 'kategori catatan harian');
            }
        }
    }
    foreach ($trxIn as $t) {
        if (!is_array($t) || str($t['id'] ?? '', 80) === '') out(422, ['error' => 'Format transaksi tidak valid.']);
        requireEnum($t['type'] ?? '', $allowedCats, 'kategori transaksi');
        requireEnum($t['status'] ?? 'Berhasil', $allowedTrxStatuses, 'status transaksi');
    }
    foreach ($piutangIn as $p) {
        if (!is_array($p) || str($p['id'] ?? '', 80) === '') out(422, ['error' => 'Format piutang tidak valid.']);
        requireEnum($p['status'] ?? '', $allowedPiutangStatuses, 'status piutang');
    }
    foreach ($utangIn as $x) {
        if (!is_array($x) || str($x['id'] ?? '', 80) === '') out(422, ['error' => 'Format utang tidak valid.']);
        requireEnum($x['category'] ?? '', $allowedUtangCats, 'kategori utang');
        requireEnum($x['status'] ?? '', $allowedUtangStatuses, 'status utang');
    }
    if (is_array($s['userProfile'] ?? null)) {
        $p = $s['userProfile'];
        if (str($p['fullName'] ?? '', 150) === '' || str($p['businessName'] ?? '', 200) === '') {
            out(422, ['error' => 'Nama pemilik dan nama usaha wajib diisi.']);
        }
        if (strlen(preg_replace('/\D/', '', str($p['phone'] ?? '', 30))) < 8) {
            out(422, ['error' => 'Nomor telepon wajib diisi minimal 8 digit.']);
        }
    }

    $baseVersion = (isset($body['baseVersion']) && is_numeric($body['baseVersion'])) ? (int)$body['baseVersion'] : null;
    $forceOverwrite = !empty($body['forceOverwrite']);

    $pdo->beginTransaction();
    try {
        $vStmt = $pdo->prepare('SELECT data_version FROM users WHERE id = ? FOR UPDATE');
        $vStmt->execute([$uid]);
        $serverVersion = (int)$vStmt->fetchColumn();
        if (!$forceOverwrite) {
            if ($baseVersion !== null && $baseVersion !== $serverVersion) {
                $pdo->rollBack();
                out(409, [
                    'error' => 'Data di server telah diperbarui dari perangkat lain. Muat ulang data terbaru agar perubahan tidak saling menimpa.',
                    'code' => 'VERSION_CONFLICT',
                    'serverVersion' => $serverVersion,
                ]);
            }
            if ($baseVersion === null) {
                $hasExisting = $pdo->prepare('SELECT 1 FROM outlets WHERE user_id = ? LIMIT 1');
                $hasExisting->execute([$uid]);
                if ($hasExisting->fetchColumn()) {
                    $pdo->rollBack();
                    out(409, [
                        'error' => 'Data di server sudah ada dan perlu dimuat ulang sebelum menyimpan.',
                        'code' => 'VERSION_CONFLICT',
                        'serverVersion' => $serverVersion,
                    ]);
                }
            }
        }
        // Hapus data lama; outlets menghapus period_setups, monthly_books, daily_entries via CASCADE
        foreach (['outlets','transactions','piutang','piutang_receipts','utang','utang_payments'] as $t) {
            $pdo->prepare("DELETE FROM $t WHERE user_id = ?")->execute([$uid]);
        }
        $ins = fn(string $sql) => $pdo->prepare($sql);

        $st = $ins('INSERT INTO outlets (user_id,id,name,short_name,address,business_type,sort_order) VALUES (?,?,?,?,?,?,?)');
        foreach (array_values($s['outlets'] ?? []) as $i => $o) {
            $st->execute([$uid, str($o['id'], 80), str($o['name'], 200), str($o['shortName'] ?? '', 60),
                          str($o['address'] ?? '', 300), str($o['businessType'] ?? '', 100) ?: null, $i]);
        }
        $st = $ins('INSERT INTO period_setups (user_id,outlet_id,span,anchor_month) VALUES (?,?,?,?)');
        foreach (($s['periodSetupByOutlet'] ?? []) as $oid => $p) {
            if (is_array($p)) $st->execute([$uid, (string)$oid, max(1, min(24, (int)$p['span'])), str($p['anchorMonth'], 7)]);
        }
        $stB = $ins('INSERT INTO monthly_books (user_id,outlet_id,id,month_index_label,month_title,mode,completeness_label,is_current_month,omzet,hpp,opex,aset,projected_omzet,projected_net,sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
        $stE = $ins('INSERT INTO daily_entries (user_id,outlet_id,book_id,id,entry_date,category,amount,note,entry_outlet_id,entry_outlet_name,sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
        foreach (($s['booksByOutlet'] ?? []) as $oid => $list) {
            foreach (array_values($list) as $i => $b) {
                $stB->execute([$uid, (string)$oid, str($b['id'], 40), str($b['monthIndexLabel'] ?? '', 40), str($b['monthTitle'] ?? '', 60),
                    ($b['mode'] ?? '') === 'Harian' ? 'Harian' : 'Sekaligus', str($b['completenessLabel'] ?? '', 60),
                    !empty($b['isCurrentMonth']) ? 1 : 0, money($b['omzet'] ?? 0), money($b['hpp'] ?? 0), money($b['opex'] ?? 0), money($b['aset'] ?? 0),
                    isset($b['projectedOmzet']) ? money($b['projectedOmzet']) : null,
                    isset($b['projectedNet']) ? money($b['projectedNet']) : null, $i]);
                foreach (array_values($b['dailyEntries'] ?? []) as $ei => $e) {
                    $stE->execute([$uid, (string)$oid, str($b['id'], 40), str($e['id'], 80), dt($e['date'] ?? ''), str($e['category'], 20),
                        money($e['amount'] ?? 0), str($e['note'] ?? '', 300), oid($e['outletId'] ?? null), isset($e['outletName']) ? str($e['outletName'], 200) : null, $ei]);
                }
            }
        }
        $st = $ins('INSERT INTO transactions (user_id,id,code,date_label,title,entity,outlet_id,outlet_name,type,amount,status,sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
        foreach (array_values($s['transactions'] ?? []) as $i => $t) {
            $st->execute([$uid, str($t['id'], 80), str($t['code'], 40), str($t['dateLabel'], 60), str($t['title'], 200), str($t['entity'] ?? '', 200),
                str($t['outletId'], 80), str($t['outletName'] ?? '', 200), str($t['type'], 20), money($t['amount']), str($t['status'] ?? 'Berhasil', 20), $i]);
        }
        $st = $ins('INSERT INTO piutang (user_id,id,outlet_id,invoice_no,initials,customer_name,customer_type,description,whatsapp,total_amount,paid_amount,issue_date,due_date,category,status,sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
        foreach (array_values($s['piutangList'] ?? []) as $i => $p) {
            $st->execute([$uid, str($p['id'], 80), oid($p['outletId'] ?? null), str($p['invoiceNo'], 60), str($p['initials'] ?? '', 8), str($p['customerName'], 200),
                str($p['customerType'] ?? '', 100), str($p['description'] ?? '', 300), str($p['whatsapp'] ?? '', 30), money($p['totalAmount']), money($p['paidAmount'] ?? 0),
                dt($p['issueDate'] ?? ''), dt($p['dueDate'] ?? ''), str($p['category'] ?? '', 120), str($p['status'], 20), $i]);
        }
        $synced = array_flip($s['syncedPiutangReceiptIds'] ?? []);
        $st = $ins('INSERT INTO piutang_receipts (user_id,id,outlet_id,customer_name,note,date_label,pay_date,amount,channel,is_synced,sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
        foreach (array_values($s['piutangReceipts'] ?? []) as $i => $r) {
            $st->execute([$uid, str($r['id'], 80), oid($r['outletId'] ?? null), str($r['customerName'], 200), str($r['note'] ?? '', 300),
                str($r['dateLabel'] ?? '', 60), dt($r['dateIso'] ?? ''), money($r['amount']), str($r['channel'] ?? '', 80), isset($synced[$r['id']]) ? 1 : 0, $i]);
        }
        $st = $ins('INSERT INTO utang (user_id,id,outlet_id,invoice_no,creditor_name,creditor_type,description,category,total_amount,paid_amount,issue_date,due_date,status,installment_note,sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
        foreach (array_values($s['utangList'] ?? []) as $i => $x) {
            $st->execute([$uid, str($x['id'], 80), oid($x['outletId'] ?? null), str($x['invoiceNo'], 60), str($x['creditorName'], 200), str($x['creditorType'] ?? '', 100),
                str($x['description'] ?? '', 300), str($x['category'], 20), money($x['totalAmount']), money($x['paidAmount'] ?? 0),
                dt($x['issueDate'] ?? ''), dt($x['dueDate'] ?? ''), str($x['status'], 20), isset($x['installmentNote']) ? str($x['installmentNote'], 200) : null, $i]);
        }
        $synced = array_flip($s['syncedUtangPaymentIds'] ?? []);
        $st = $ins('INSERT INTO utang_payments (user_id,id,outlet_id,creditor_name,channel_note,ref_code,date_label,pay_date,amount,badge_text,category,is_synced,sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)');
        foreach (array_values($s['utangPayments'] ?? []) as $i => $r) {
            $st->execute([$uid, str($r['id'], 80), oid($r['outletId'] ?? null), str($r['creditorName'], 200), str($r['channelNote'] ?? '', 200),
                str($r['refCode'] ?? '', 60), str($r['dateLabel'] ?? '', 60), dt($r['dateIso'] ?? ''), money($r['amount']), str($r['badgeText'] ?? '', 60), in_array($r['category'] ?? '', ['Operasional','HPP','Data Aset'], true) ? $r['category'] : null, isset($synced[$r['id']]) ? 1 : 0, $i]);
        }
        $pdo->prepare('REPLACE INTO user_prefs (user_id,last_input_dates,seen_notifications) VALUES (?,?,?)')
            ->execute([$uid, json_encode($s['lastInputDateByOutlet'] ?? new stdClass), json_encode($s['seenNotificationIds'] ?? [])]);

        // Profil usaha ikut diperbarui + naikkan versi data
        if (is_array($s['userProfile'] ?? null)) {
            $p = $s['userProfile'];
            $pdo->prepare('UPDATE users SET full_name=?, phone=?, business_name=?, business_type=?, city=?, data_version = data_version + 1 WHERE id=?')
                ->execute([str($p['fullName'] ?? '', 150), str($p['phone'] ?? '', 30), str($p['businessName'] ?? '', 200),
                           str($p['businessType'] ?? '', 100), str($p['city'] ?? '', 100), $uid]);
        } else {
            $pdo->prepare('UPDATE users SET data_version = data_version + 1 WHERE id=?')->execute([$uid]);
        }
        $nextVersion = $serverVersion + 1;
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        error_log('[Kredika API] Save state error: ' . $e->getMessage());
        out(500, ['error' => 'Gagal menyimpan data.']);
    }
    out(200, ['ok' => true, 'version' => $nextVersion, 'savedAt' => date('c')]);
}

out(404, ['error' => 'Endpoint tidak dikenal.']);
