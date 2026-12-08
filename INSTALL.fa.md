# نصب فرم روی cPanel و اتصال به Supabase

## پیش‌نیاز
- PHP 8.2+ با افزونه cURL و JSON
- HTTPS فعال
- پروژه Supabase مشتری با Migrationهای Nobat و Edge Function عمومی `public-booking` از قبل آماده باشد.
- Turnstile Site Key برای دامنه فرم؛ Secret Key باید از قبل در Supabase Edge Function Secrets با نام `TURNSTILE_SECRET_KEY` ثبت شده باشد.

## نصب
1. فایل‌های این مخزن را در ریشه دامنه یا پوشه سایت قرار دهید.
2. در `installer/INSTALLER-KEY.php` یک رمز تصادفی بلند و اختصاصی قرار دهید. مقدار واقعی را هرگز در مخزن عمومی commit نکنید.
3. با HTTPS مسیر `/installer/` را باز کنید و Supabase URL، Publishable Key، Slug و Turnstile Site Key را وارد کنید.
4. تنظیمات در `/.formphp-cpanel-private/config.php` خارج از `public_html` ذخیره می‌شود؛ اگر هاست اجازه ساخت فایل خارج از webroot را ندهد، نصب متوقف می‌شود. مجوز 777 ندهید.
5. پس از موفقیت، پوشه `installer` را تغییر نام دهید یا حذف کنید.
6. فرم را باز کنید و رزرو آزمایشی انجام دهید.

## API
- GET `/api/config`
- GET `/api/catalog`
- GET `/api/slots?service_id=...&date=YYYY-MM-DD`
- POST `/api/book`
- POST `/api/lookup`

PHP فقط واسط هم‌مبدأ است و درخواست‌ها را به Supabase Edge Function `public-booking` منتقل می‌کند. Service Role Key در cPanel ذخیره نمی‌شود.

## نکته مهم
این نصب‌کننده فقط تنظیمات اتصال را می‌نویسد؛ پروژه خالی Supabase را از صفر به دیتابیس کامل Nobat تبدیل نمی‌کند. Migrationهای اپ Nobat و تابع `public-booking` باید از قبل روی پروژه مشتری اعمال و Deploy شده باشند.
