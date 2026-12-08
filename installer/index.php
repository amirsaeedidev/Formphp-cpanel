<?php
declare(strict_types=1);

$secure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'secure' => $secure,
    'httponly' => true,
    'samesite' => 'Strict',
]);
session_start();
header('Cache-Control: no-store, max-age=0');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');

$home = dirname(__DIR__, 2);
$privateDir = $home . '/.formphp-cpanel-private';
$configFile = $privateDir . '/config.php';
$receiptDir = $privateDir . '/receipts';
$keyFile = __DIR__ . '/INSTALLER-KEY.php';
$installKey = is_file($keyFile) ? (string)require $keyFile : '';
$error = '';
$done = false;

function testPublicBooking(string $url, string $key, string $slug): array {
    if (!function_exists('curl_init')) return [false, 'روی هاست PHP cURL فعال نیست.'];
    $endpoint = rtrim($url, '/') . '/functions/v1/public-booking?' . http_build_query([
        'action' => 'catalog',
        'slug' => $slug,
    ]);
    $curl = curl_init($endpoint);
    curl_setopt_array($curl, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_CONNECTTIMEOUT => 8,
        CURLOPT_TIMEOUT => 20,
        CURLOPT_HTTPHEADER => [
            'apikey: ' . $key,
            'Authorization: Bearer ' . $key,
            'Accept: application/json',
        ],
        CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
    ]);
    $response = curl_exec($curl);
    $status = (int)curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    $error = curl_error($curl);
    curl_close($curl);
    if ($response === false) return [false, 'اتصال به Supabase برقرار نشد: ' . $error];
    $data = json_decode($response, true);
    if ($status < 200 || $status >= 300 || !is_array($data)) {
        $code = is_array($data) ? (string)($data['error'] ?? '') : '';
        return [false, 'Supabase یا Edge Function پاسخ معتبر نداد (HTTP ' . $status . ($code ? '، ' . $code : '') . ').'];
    }
    if (empty($data['business']['name']) || !is_array($data['services'] ?? null) || empty($data['services'])) {
        return [false, 'اتصال برقرار شد، اما آرایشگاه حداقل یک خدمت فعال ندارد یا Slug اشتباه است.'];
    }

    $serviceId = (string)($data['services'][0]['id'] ?? '');
    if ($serviceId === '') return [false, 'شناسه خدمت فعال از Supabase دریافت نشد.'];
    try {
        $timezone = new DateTimeZone((string)($data['business']['timezone'] ?? 'Asia/Tehran'));
    } catch (Throwable $e) {
        $timezone = new DateTimeZone('Asia/Tehran');
    }
    $today = (new DateTimeImmutable('now', $timezone))->format('Y-m-d');
    $calendarUrl = rtrim($url, '/') . '/functions/v1/public-booking?' . http_build_query([
        'action' => 'calendar',
        'slug' => $slug,
        'service_id' => $serviceId,
        'start_date' => $today,
        'days' => 1,
    ]);
    $calendarCurl = curl_init($calendarUrl);
    curl_setopt_array($calendarCurl, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_CONNECTTIMEOUT => 8,
        CURLOPT_TIMEOUT => 20,
        CURLOPT_HTTPHEADER => [
            'apikey: ' . $key,
            'Authorization: Bearer ' . $key,
            'Accept: application/json',
        ],
        CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_SSL_VERIFYHOST => 2,
    ]);
    $calendarResponse = curl_exec($calendarCurl);
    $calendarStatus = (int)curl_getinfo($calendarCurl, CURLINFO_RESPONSE_CODE);
    curl_close($calendarCurl);
    $calendarData = is_string($calendarResponse) ? json_decode($calendarResponse, true) : null;
    if ($calendarResponse === false || $calendarStatus < 200 || $calendarStatus >= 300 ||
        !is_array($calendarData) || !is_array($calendarData['dates'] ?? null)) {
        return [false, 'نسخه Edge Function هنوز API تقویم را ندارد یا اطلاعات ساعات کاری/تعطیلات قابل خواندن نیست. نسخه جدید public-booking را Deploy کنید.'];
    }

    return [true, 'اتصال Supabase، خدمات و API تقویم تأیید شد.'];
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $postedKey = (string)($_POST['installer_key'] ?? '');
    $csrf = (string)($_POST['csrf'] ?? '');
    if ($installKey === '' || str_starts_with($installKey, 'CHANGE-THIS-') ||
        !hash_equals($installKey, $postedKey)) {
        $error = 'کد نصب معتبر نیست؛ ابتدا INSTALLER-KEY.php را با یک رمز تصادفی بلند تغییر دهید.';
    } elseif (!hash_equals((string)($_SESSION['csrf'] ?? ''), $csrf)) {
        $error = 'نشست معتبر نیست؛ صفحه را تازه‌سازی کنید.';
    } else {
        $url = rtrim(trim((string)($_POST['supabase_url'] ?? '')), '/');
        $publishableKey = trim((string)($_POST['publishable_key'] ?? ''));
        $slug = trim((string)($_POST['booking_slug'] ?? ''));
        $siteKey = trim((string)($_POST['turnstile_site_key'] ?? ''));
        $parsed = parse_url($url);

        if (!filter_var($url, FILTER_VALIDATE_URL) || !str_starts_with($url, 'https://') ||
            !str_ends_with(strtolower((string)($parsed['host'] ?? '')), '.supabase.co')) {
            $error = 'آدرس پروژه Supabase معتبر نیست.';
        } elseif (!str_starts_with($publishableKey, 'sb_publishable_') &&
            !str_starts_with($publishableKey, 'eyJ')) {
            $error = 'Publishable / anon key معتبر نیست. Service Role Key را وارد نکنید.';
        } elseif (!preg_match('/^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/i', $slug)) {
            $error = 'Booking Slug معتبر نیست.';
        } elseif ($siteKey === '' || strlen($siteKey) > 512) {
            $error = 'Turnstile Site Key را وارد کنید.';
        } else {
            [$connected, $connectionMessage] = testPublicBooking($url, $publishableKey, $slug);
            if (!$connected) {
                $error = $connectionMessage;
            } elseif (!is_dir($privateDir) && !mkdir($privateDir, 0700, true)) {
                $error = 'ساخت پوشه خصوصی خارج از public_html ممکن نشد. سطح دسترسی هاست را بررسی کنید.';
            } elseif (!is_dir($receiptDir) && !mkdir($receiptDir, 0700, true)) {
                $error = 'ساخت پوشه خصوصی رسیدها ممکن نشد.';
            } else {
                $data = "<?php\nreturn " . var_export([
                    'supabase_url' => $url,
                    'publishable_key' => $publishableKey,
                    'booking_slug' => $slug,
                    'turnstile_site_key' => $siteKey,
                ], true) . ";\n";
                $tmp = $configFile . '.tmp';
                if (file_put_contents($tmp, $data, LOCK_EX) === false || !rename($tmp, $configFile)) {
                    @unlink($tmp);
                    $error = 'ذخیره تنظیمات امن انجام نشد.';
                } else {
                    @chmod($privateDir, 0700);
                    @chmod($receiptDir, 0700);
                    @chmod($configFile, 0600);
                    $done = true;
                }
            }
        }
    }
}
$_SESSION['csrf'] = bin2hex(random_bytes(24));
?><!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>نصب فرم رزرو</title>
<style>
*{box-sizing:border-box}body{font-family:Tahoma,sans-serif;background:#f7f3f5;padding:24px;color:#29232a;margin:0}
.box{max-width:560px;margin:6vh auto;background:white;padding:28px;border-radius:20px;box-shadow:0 12px 40px #0001}
label{display:block;margin:16px 0 7px;font-size:13px}input{width:100%;padding:13px;border:1px solid #ddd;border-radius:10px;font:inherit}
button{margin-top:22px;padding:13px 22px;background:#a64d72;color:white;border:0;border-radius:12px;font:inherit;cursor:pointer}
.muted{color:#666;line-height:2;font-size:13px}.error{color:#b42318;line-height:1.9}.ok{color:#087443;line-height:1.9}
</style>
</head>
<body><main class="box">
<h2>راه‌اندازی فرم رزرو</h2>
<p class="muted">این نصب‌کننده ابتدا اتصال واقعی به Edge Function رزرو را بررسی می‌کند. فایل رسیدها در پوشه خصوصی هاست ذخیره می‌شود و نسخه همگام با اپلیکیشن در Storage خصوصی Supabase قرار می‌گیرد. فقط Publishable Key را وارد کنید؛ Service Role Key ممنوع است.</p>
<?php if ($error): ?><p class="error"><?=htmlspecialchars($error, ENT_QUOTES, 'UTF-8')?></p><?php endif; ?>
<?php if ($done): ?>
<p class="ok">اتصال Supabase و اطلاعات آرایشگاه تأیید شد و تنظیمات با موفقیت ذخیره شدند.</p>
<p class="muted">اکنون فرم را آزمایش کنید. پس از تست موفق، پوشه installer را حذف یا تغییرنام دهید.</p>
<?php else: ?>
<form method="post" autocomplete="off">
<input type="hidden" name="csrf" value="<?=htmlspecialchars($_SESSION['csrf'], ENT_QUOTES, 'UTF-8')?>">
<label>کد نصب اختصاصی</label><input type="password" name="installer_key" required autocomplete="new-password">
<label>Supabase Project URL</label><input type="url" name="supabase_url" placeholder="https://project.supabase.co" required>
<label>Supabase Publishable Key</label><input name="publishable_key" required autocomplete="off">
<label>Booking Slug آرایشگاه</label><input name="booking_slug" required>
<label>Cloudflare Turnstile Site Key</label><input name="turnstile_site_key" required>
<button type="submit">بررسی اتصال و ذخیره تنظیمات</button>
</form>
<?php endif; ?>
</main></body></html>
