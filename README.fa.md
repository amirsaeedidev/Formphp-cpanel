# فرم رزرو DataDate — نسخه cPanel + Supabase

این مخزن نسخه مستقل فرم مشتری برای میزبانی روی هاست cPanel است. ظاهر و جریان فرم از نسخه Cloudflare در مخزن Formphp گرفته شده و برای cPanel از PHP به‌عنوان API proxy هم‌مبدأ استفاده می‌کند.

## اجزای پروژه
- `index.html`: فرم رزرو مشتری.
- `src/main.js` و `src/styles.css`: منطق و استایل فرم.
- `assets/`: فونت‌ها، آیکون‌ها، تصاویر و انیمیشن‌های فرم.
- `api/index.php`: واسط PHP برای APIهای رزرو و پیگیری.
- `installer/`: نصب‌کننده مرورگری برای ثبت تنظیمات اتصال Supabase.

## نصب
راهنمای کامل: [INSTALL.fa.md](INSTALL.fa.md)

پیش‌نیازها:
- PHP 8.2 یا بالاتر
- افزونه PHP cURL
- HTTPS
- پروژه Supabase مشتری با Migrationهای Nobat و Edge Function `public-booking` آماده
- Turnstile Site Key و Secret Key که Secret آن باید در Supabase Edge Function Secrets ثبت شده باشد.

## امنیت
- فقط Supabase Publishable Key در تنظیمات فرم استفاده می‌شود.
- Service Role Key هرگز در مرورگر یا cPanel config این فرم قرار نمی‌گیرد.
- تنظیمات در `/.formphp-cpanel-private/config.php` خارج از `public_html` نگهداری می‌شود.
- RLS و منطق رزرو/اعتبارسنجی در Supabase Edge Function باقی می‌ماند.
- بعد از نصب موفق، پوشه installer را حذف یا تغییرنام دهید.

## API
`GET /api/config`, `GET /api/catalog`, `GET /api/slots`, `POST /api/book`, `POST /api/lookup`.

## محدودیت فعلی
Installer فقط تنظیمات اتصال را ذخیره می‌کند؛ ساخت دیتابیس کامل Nobat و Deploy کردن Edge Function روی پروژه خالی Supabase را انجام نمی‌دهد. این نسخه تا اجرای تست رزرو واقعی روی هاست و پروژه آزمایشی، آماده تولید محسوب نمی‌شود.
