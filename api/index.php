<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, max-age=0');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');

function reply(array $data, int $status = 200): never {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function loadConfig(): array {
    $file = dirname(__DIR__, 2) . '/.formphp-cpanel-private/config.php';
    if (!is_file($file)) reply(['error' => 'form_not_configured'], 503);
    $config = require $file;
    if (!is_array($config)) reply(['error' => 'form_not_configured'], 503);
    return $config;
}

function receiptImage(?array $body): ?array {
    if (!$body || empty($body['receipt_image_base64'])) return null;

    $encoded = trim((string)$body['receipt_image_base64']);
    $mime = strtolower(trim((string)($body['receipt_mime_type'] ?? '')));
    if ($encoded === '' || strlen($encoded) > 7100000) reply(['error' => 'RECEIPT_TOO_LARGE'], 413);
    if (!in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)) {
        reply(['error' => 'RECEIPT_MIME_NOT_ALLOWED'], 400);
    }

    $bytes = base64_decode($encoded, true);
    if ($bytes === false || $bytes === '' || strlen($bytes) > 5 * 1024 * 1024) {
        reply(['error' => 'RECEIPT_BASE64_INVALID'], 400);
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $detected = $finfo->buffer($bytes);
    if ($detected !== $mime) reply(['error' => 'RECEIPT_SIGNATURE_MISMATCH'], 400);

    $image = @getimagesizefromstring($bytes);
    if ($image === false || ($image[0] ?? 0) < 1 || ($image[1] ?? 0) < 1 ||
        ($image[0] ?? 0) > 12000 || ($image[1] ?? 0) > 12000) {
        reply(['error' => 'RECEIPT_IMAGE_INVALID'], 400);
    }

    $extension = $mime === 'image/jpeg' ? 'jpg' : ($mime === 'image/png' ? 'png' : 'webp');
    return ['bytes' => $bytes, 'mime' => $mime, 'extension' => $extension, 'size' => strlen($bytes)];
}

function enforceLocalBookingRateLimit(): void {
    $privateDir = dirname(__DIR__, 2) . '/.formphp-cpanel-private';
    if (!is_dir($privateDir) && !mkdir($privateDir, 0700, true)) {
        reply(['error' => 'private_storage_unavailable'], 503);
    }
    $file = $privateDir . '/rate-limits.json';
    $handle = fopen($file, 'c+');
    if ($handle === false) reply(['error' => 'rate_limit_unavailable'], 503);
    flock($handle, LOCK_EX);
    $contents = stream_get_contents($handle);
    $state = is_string($contents) ? json_decode($contents, true) : [];
    if (!is_array($state)) $state = [];
    $now = time();
    foreach ($state as $key => $timestamps) {
        $state[$key] = array_values(array_filter(
            is_array($timestamps) ? $timestamps : [],
            static fn($stamp) => is_int($stamp) && $stamp > $now - 600
        ));
        if (!$state[$key]) unset($state[$key]);
    }
    $ip = (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown');
    $key = hash('sha256', $ip . '|public-booking');
    $recent = $state[$key] ?? [];
    if (count($recent) >= 10) {
        flock($handle, LOCK_UN);
        fclose($handle);
        reply(['error' => 'rate_limit_exceeded'], 429);
    }
    $recent[] = $now;
    $state[$key] = $recent;
    ftruncate($handle, 0);
    rewind($handle);
    fwrite($handle, json_encode($state));
    fflush($handle);
    flock($handle, LOCK_UN);
    fclose($handle);
    @chmod($file, 0600);
}

function saveLocalReceipt(array $receipt, array $config): string {
    $privateDir = dirname(__DIR__, 2) . '/.formphp-cpanel-private';
    $receiptDir = $privateDir . '/receipts';
    if (!is_dir($receiptDir) && !mkdir($receiptDir, 0700, true)) {
        reply(['error' => 'receipt_local_storage_unavailable'], 507);
    }
    @chmod($privateDir, 0700);
    @chmod($receiptDir, 0700);
    $tmp = $receiptDir . '/.upload-' . bin2hex(random_bytes(16)) . '.tmp';
    $written = file_put_contents($tmp, $receipt['bytes'], LOCK_EX);
    if ($written !== $receipt['size']) {
        @unlink($tmp);
        reply(['error' => 'receipt_local_storage_failed'], 507);
    }
    @chmod($tmp, 0600);
    return $tmp;
}

function finalizeLocalReceipt(string $tmp, array $receipt, string $reference): void {
    if (!preg_match('/^(?:[0-9]{6}|DT-[A-F0-9]{16}|[0-9A-Z]{9,12})$/', $reference)) {
        @unlink($tmp);
        return;
    }
    $dir = dirname($tmp);
    $name = $reference . '.' . $receipt['extension'];
    $target = $dir . '/' . $name;
    if (!@rename($tmp, $target)) {
        @unlink($tmp);
        error_log('Formphp cPanel: could not finalize local receipt archive');
        return;
    }
    @chmod($target, 0600);
    $metadata = [
        'reference' => $reference,
        'file' => $name,
        'mime_type' => $receipt['mime'],
        'size_bytes' => $receipt['size'],
        'stored_at' => gmdate(DATE_ATOM),
        'supabase_mirror' => 'appointment-receipts',
    ];
    @file_put_contents($dir . '/' . $reference . '.json',
        json_encode($metadata, JSON_UNESCAPED_SLASHES), LOCK_EX);
    @chmod($dir . '/' . $reference . '.json', 0600);
}

$action = basename(parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '');
if ($action === 'index.php') $action = (string)($_GET['action'] ?? '');
$methods = [
    'config' => 'GET',
    'manifest' => 'GET',
    'catalog' => 'GET',
    'calendar' => 'GET',
    'slots' => 'GET',
    'book' => 'POST',
    'lookup' => 'POST',
    'receipt-upload' => 'POST',
    'receipt-delete' => 'POST',
];
if (!isset($methods[$action])) reply(['error' => 'not_found'], 404);
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method !== $methods[$action]) reply(['error' => 'method_not_allowed'], 405);

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$host = strtolower(explode(':', $_SERVER['HTTP_HOST'] ?? '')[0]);
if ($origin !== '') {
    $parsedOrigin = parse_url($origin);
    if (!$parsedOrigin || strtolower((string)($parsedOrigin['host'] ?? '')) !== $host ||
        ($parsedOrigin['scheme'] ?? '') !== 'https') {
        reply(['error' => 'origin_not_allowed'], 403);
    }
}

$config = loadConfig();
$supabaseUrl = rtrim((string)($config['supabase_url'] ?? ''), '/');
$publishableKey = (string)($config['publishable_key'] ?? '');
$slug = (string)($config['booking_slug'] ?? '');
$siteKey = (string)($config['turnstile_site_key'] ?? '');
$parsedSupabase = parse_url($supabaseUrl);
if (!filter_var($supabaseUrl, FILTER_VALIDATE_URL) || !str_starts_with($supabaseUrl, 'https://') ||
    !str_ends_with(strtolower((string)($parsedSupabase['host'] ?? '')), '.supabase.co') ||
    (!str_starts_with($publishableKey, 'sb_publishable_') && !str_starts_with($publishableKey, 'eyJ')) ||
    !preg_match('/^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/i', $slug)) {
    reply(['error' => 'form_not_configured'], 503);
}

if ($action === 'config') {
    $configUrl = $supabaseUrl . '/functions/v1/public-booking?' . http_build_query(['action' => 'config', 'slug' => $slug]);
    $configCurl = curl_init($configUrl);
    curl_setopt_array($configCurl, [
        CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_TIMEOUT => 10,
        CURLOPT_HTTPHEADER => ['apikey: ' . $publishableKey, 'Authorization: Bearer ' . $publishableKey, 'Accept: application/json'],
        CURLOPT_PROTOCOLS => CURLPROTO_HTTPS, CURLOPT_SSL_VERIFYPEER => true, CURLOPT_SSL_VERIFYHOST => 2,
    ]);
    $configResponse = curl_exec($configCurl);
    $configStatus = (int)curl_getinfo($configCurl, CURLINFO_RESPONSE_CODE);
    curl_close($configCurl);
    $remoteConfig = is_string($configResponse) ? json_decode($configResponse, true) : null;
    if ($configStatus < 200 || $configStatus >= 300 || !is_array($remoteConfig)) reply(['error' => 'security_settings_unavailable'], 503);
    $enabled = ($remoteConfig['turnstile_enabled'] ?? true) !== false;
    reply(['configured' => true, 'turnstileEnabled' => $enabled, 'turnstileSiteKey' => $enabled ? $siteKey : '', 'supabaseUrl' => $supabaseUrl, 'publishableKey' => $publishableKey]);
}

$body = null;
if ($method === 'POST') {
    $contentType = strtolower((string)($_SERVER['CONTENT_TYPE'] ?? ''));
    if (!str_contains($contentType, 'application/json')) reply(['error' => 'invalid_content_type'], 415);
    $raw = file_get_contents('php://input') ?: '';
    if (strlen($raw) > 7200000) reply(['error' => 'request_too_large'], 413);
    $body = json_decode($raw, true);
    if (!is_array($body)) reply(['error' => 'invalid_json'], 400);
    if ($action === 'book') {
        $name = trim((string)($body['name'] ?? ''));
        $phone = preg_replace('/[^0-9+]/', '', (string)($body['phone'] ?? ''));
        $nameLength = preg_match_all('/./us', $name);
        if ($nameLength === false || $nameLength < 2 || $nameLength > 160 ||
            strlen($phone) < 10 || strlen($phone) > 16) {
            reply(['error' => 'invalid_customer_details'], 422);
        }
    }
}

$query = ['action' => $action === 'manifest' ? 'catalog' : $action, 'slug' => $slug];
if ($action === 'slots' || $action === 'calendar') {
    $serviceId = (string)($_GET['service_id'] ?? '');
    if (!preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i', $serviceId)) {
        reply(['error' => 'invalid_request'], 400);
    }
    $query['service_id'] = $serviceId;
    if ($action === 'slots') {
        $date = (string)($_GET['date'] ?? '');
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) reply(['error' => 'invalid_request'], 400);
        $query['date'] = $date;
    } else {
        $startDate = (string)($_GET['start_date'] ?? '');
        $days = filter_var($_GET['days'] ?? 30, FILTER_VALIDATE_INT);
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $startDate) || $days === false || $days < 1 || $days > 60) {
            reply(['error' => 'invalid_request'], 400);
        }
        $query['start_date'] = $startDate;
        $query['days'] = $days;
    }
}
if ($action === 'lookup') {
    $reference = strtoupper(trim((string)($body['reference'] ?? '')));
    if (!preg_match('/^(?:[0-9]{6}|DT-[A-F0-9]{16}|[0-9A-Z]{9,12})$/', $reference)) reply(['error' => 'invalid_tracking_code'], 400);
    $query['reference'] = $reference;
}

if (in_array($action, ['book', 'receipt-upload', 'receipt-delete'], true)) enforceLocalBookingRateLimit();
$receipt = $action === 'book' ? receiptImage($body) : null;
$localReceiptTmp = $receipt ? saveLocalReceipt($receipt, $config) : null;

$headers = [
    'apikey: ' . $publishableKey,
    'Authorization: Bearer ' . $publishableKey,
    'Accept: application/json',
];
if ($action === 'lookup' && !empty($body['turnstile_token']) && is_string($body['turnstile_token'])) $headers[] = 'x-turnstile-token: ' . $body['turnstile_token'];
$remoteIp = (string)($_SERVER['REMOTE_ADDR'] ?? '');
if (filter_var($remoteIp, FILTER_VALIDATE_IP)) $headers[] = 'x-forwarded-for: ' . $remoteIp;
if ($body !== null) $headers[] = 'Content-Type: application/json';

$upstreamMethod = $action === 'lookup' ? 'GET' : $method;
$endpoint = $supabaseUrl . '/functions/v1/public-booking?' . http_build_query($query);
$curl = curl_init($endpoint);
curl_setopt_array($curl, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_FOLLOWLOCATION => false,
    CURLOPT_CONNECTTIMEOUT => 8,
    CURLOPT_TIMEOUT => 30,
    CURLOPT_HTTPHEADER => $headers,
    CURLOPT_CUSTOMREQUEST => $upstreamMethod,
    CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
    CURLOPT_SSL_VERIFYPEER => true,
    CURLOPT_SSL_VERIFYHOST => 2,
]);
if ($action === 'book') {
    curl_setopt($curl, CURLOPT_POSTFIELDS, json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
}
$response = curl_exec($curl);
$status = (int)curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
$curlError = curl_error($curl);
curl_close($curl);

if ($response === false) {
    if ($localReceiptTmp) @unlink($localReceiptTmp);
    error_log('Formphp cPanel upstream request failed: ' . $curlError);
    reply(['error' => 'booking_service_unavailable'], 502);
}

$decoded = json_decode($response, true);
if ($action === 'manifest') {
    if ($status < 200 || $status >= 300 || !is_array($decoded)) reply(['error' => 'pwa_manifest_unavailable'], 503);
    $business = is_array($decoded['business'] ?? null) ? $decoded['business'] : [];
    $form = is_array($business['form'] ?? null) ? $business['form'] : [];
    $name = trim((string)($business['name'] ?? 'رزرو آنلاین نوبت'));
    if ($name === '') $name = 'رزرو آنلاین نوبت';
    $logo = (string)($business['logo_url'] ?? '');
    if (!filter_var($logo, FILTER_VALIDATE_URL) || !str_starts_with(strtolower($logo), 'https://')) {
        $logo = '../assets/favicon.svg';
        $iconType = 'image/svg+xml';
        $iconSizes = 'any';
    } else {
        $logoPath = (string)(parse_url($logo, PHP_URL_PATH) ?: '');
        $logoExtension = strtolower(pathinfo($logoPath, PATHINFO_EXTENSION));
        $iconType = match ($logoExtension) {
            'png' => 'image/png',
            'jpg', 'jpeg' => 'image/jpeg',
            'webp' => 'image/webp',
            'svg' => 'image/svg+xml',
            default => 'image/png',
        };
        $iconSizes = $logoExtension === 'svg' ? 'any' : '512x512';
    }
    $themeColors = [
        'pastel_pink' => '#d98da8',
        'pastel_purple' => '#a18bd0',
        'cream_brown' => '#85837f',
        'white' => '#f8fafc',
        'black' => '#111214',
    ];
    $theme = $themeColors[(string)($form['theme_id'] ?? 'cream_brown')] ?? '#85837f';
    reply([
        'id' => '../',
        'name' => $name . ' | رزرو نوبت',
        'short_name' => mb_substr($name, 0, 24),
        'description' => (string)($form['subtitle'] ?? 'رزرو آنلاین نوبت'),
        'lang' => 'fa',
        'dir' => 'rtl',
        'start_url' => '../?source=pwa',
        'scope' => '../',
        'display' => 'standalone',
        'display_override' => ['standalone', 'minimal-ui'],
        'orientation' => 'portrait',
        'background_color' => $theme,
        'theme_color' => $theme,
        'icons' => [
            ['src' => $logo, 'sizes' => $iconSizes, 'type' => $iconType, 'purpose' => 'any'],
            ['src' => $logo, 'sizes' => $iconSizes === 'any' ? 'any' : '512x512', 'type' => $iconType, 'purpose' => 'any maskable'],
        ],
    ]);
}
if ($localReceiptTmp) {
    if ($status >= 200 && $status < 300 && is_array($decoded)) {
        $reference = (string)($decoded['appointment']['reference'] ?? '');
        finalizeLocalReceipt($localReceiptTmp, $receipt, $reference);
    } else {
        @unlink($localReceiptTmp);
    }
}

http_response_code($status ?: 502);
echo $response;
