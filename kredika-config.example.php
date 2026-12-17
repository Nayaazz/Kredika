<?php
declare(strict_types=1);

// Letakkan file konfigurasi ini DI LUAR folder web (sejajar dengan folder htdocs/)
// dengan nama: kredika-config.php (atau config.php).
// Jika hosting memakai open_basedir yang melarang akses ke luar htdocs,
// simpan sebagai htdocs/api/config.php — file ini tetap dilindungi penjaga di bawah dan .htaccess.
if (!defined('KREDIKA_INTERNAL')) {
    http_response_code(403);
    exit;
}

return [
    'db_host' => '127.0.0.1',
    'db_name' => 'ISI_NAMA_DATABASE',
    'db_user' => 'ISI_USER_DATABASE',
    'db_pass' => 'ISI_PASSWORD_DATABASE',
    'token_days' => 30,
    'allowed_origin' => '', // Kosongkan jika frontend dan API berada di domain yang sama
    'mail' => [
        // Produksi: 'brevo'. Untuk uji lokal saja: 'file_test' (menulis log ke folder temp sistem, bukan folder web).
        'provider' => 'brevo',
        'api_key' => 'ISI_BREVO_API_KEY',
        'sender_email' => 'noreply@domain-anda.com',
        'sender_name' => 'Kredika UMKM',
    ],
];
