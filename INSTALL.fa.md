# راهنمای نصب فرم مشتری روی cPanel

## ۱. آماده‌سازی Supabase

پروژه Supabase مشتری باید از قبل دیتابیس Nobat را داشته باشد؛ این فرم دیتابیس خالی را از صفر نمی‌سازد.

1. پروژه همان آرایشگاه را در Supabase باز کنید.
2. Migrationهای شاخه `cloudflare-form-integration` در مخزن `nobat_pwa_solo` را اعمال کنید؛ به‌خصوص Migration رسیدها و `20261208100000_cloudflare_public_booking_hardening.sql`.
3. برای همگام‌سازی لحظه‌ای فرم، Migration جدید `20261209010000_public_booking_realtime_broadcast.sql` را از شاخه `cloudflare-form-integration` نیز اجرا کنید. این Migration فقط اعلان عمومیِ نام جدول و نوع تغییر را Broadcast می‌کند؛ اطلاعات مشتری ارسال نمی‌شود.
4. Edge Function به نام `public-booking` را از فایل `supabase/functions/public-booking/index.ts` در همان شاخه Deploy کنید. نسخه فعلی باید action جدید `calendar` را داشته باشد.
5. در Edge Function Secrets مقدار `TURNSTILE_SECRET_KEY` را با Secret مربوط به دامنه فرم ثبت کنید.
6. مطمئن شوید Storage خصوصی `appointment-receipts` ساخته شده و Migration مربوط به جدول `appointment_receipts` اجرا شده است.
7. از تنظیمات پروفایل کسب‌وکار، مقدار `public_slug` را بردارید. همین مقدار در نصب‌کننده وارد می‌شود.
8. Publishable Key پروژه را از بخش API Keys بردارید. استفاده از Service Role Key ممنوع است.

مخزن اپلیکیشن و Edge Function:
https://github.com/amirsaeedidev/nobat_pwa_solo/tree/cloudflare-form-integration

## ۲. آماده‌سازی Turnstile

1. در Cloudflare برای دامنه فرم یک Turnstile Widget بسازید.
2. دامنه دقیق فرم را به Widget اضافه کنید.
3. Site Key را برای نصب‌کننده نگه دارید.
4. Secret Key را فقط در Supabase Function Secrets با نام `TURNSTILE_SECRET_KEY` ثبت کنید؛ آن را در فرم یا کد JavaScript قرار ندهید.

## ۳. آپلود روی cPanel

1. دامنه یا ساب‌دامین فرم را به هاست متصل کنید.
2. SSL/HTTPS را فعال کنید.
3. فایل‌های این مخزن را در ریشه `public_html` همان دامنه آپلود و Extract کنید؛ نصب در ریشه دامنه توصیه می‌شود.
4. از cPanel > MultiPHP Manager نسخه PHP 8.2 یا بالاتر را فعال کنید.
5. افزونه‌های cURL، JSON و Fileinfo باید فعال باشند.
6. مقدار PHP `post_max_size` را حداقل 8M و `memory_limit` را حداقل 128M قرار دهید تا آپلود رسید ۵ مگابایتی در قالب JSON قطع نشود.
7. در فایل `installer/INSTALLER-KEY.php` روی سرور، مقدار placeholder را با یک رمز تصادفی بلند عوض کنید. این مقدار را در GitHub commit نکنید.

نمونه ساخت کلید تصادفی در ترمینال:
`openssl rand -hex 32`

## ۴. اجرای نصب‌کننده

مسیر زیر را با HTTPS باز کنید:

`https://YOUR-FORM-DOMAIN/installer/`

موارد زیر را وارد کنید:

| فیلد | مقدار |
|---|---|
| کد نصب اختصاصی | همان رمز داخل INSTALLER-KEY.php |
| Supabase Project URL | آدرس پروژه، مثل https://project.supabase.co |
| Publishable Key | کلید عمومی پروژه؛ نه Service Role |
| Booking Slug | مقدار public_slug آرایشگاه |
| Turnstile Site Key | Site Key دامنه فرم |

با زدن دکمه، Installer به Edge Function درخواست واقعی `catalog` و `calendar` می‌فرستد؛ نام آرایشگاه، وجود حداقل یک خدمت و پاسخ تقویم را بررسی می‌کند. فقط در صورت موفقیت، تنظیمات را ذخیره می‌کند.

تنظیمات در پوشه `/.formphp-cpanel-private/` خارج از `public_html` قرار می‌گیرند. Installer پوشه خصوصی `receipts` را نیز می‌سازد. اگر هاست اجازه ساخت پوشه خارج از webroot ندهد، نصب متوقف می‌شود؛ مجوز 777 ندهید.

## ۵. تست نهایی

1. صفحه اصلی فرم را باز کنید؛ نام آرایشگاه و خدمات باید نمایش داده شوند.
2. یک خدمت انتخاب کنید؛ تقویم باید روزهای تعطیل و روزهای بدون ظرفیت را غیرفعال نشان دهد.
3. یک روز باز انتخاب کنید؛ ساعت‌های گذشته و رزرو‌شده نباید قابل انتخاب باشند.
4. یک رزرو بدون بیعانه آزمایش کنید.
5. یک رزرو دارای بیعانه انجام دهید و تصویر JPG/PNG/WebP حداکثر ۵ مگابایت بفرستید.
6. پس از ثبت موفق، فایل اصلی باید در پوشه خصوصی هاست با نام مبتنی بر کد پیگیری ذخیره شود.
7. همان رسید باید در Storage خصوصی Supabase و جدول `appointment_receipts` ثبت شود و در اپ Nobat در بخش رسیدها قابل مشاهده باشد.
8. کد پیگیری را در فرم بررسی کنید.

پس از تست موفق، پوشه `installer` را حذف یا تغییرنام دهید.

## ۶. رفتار همگام‌سازی

- فرم با WebSocket به کانال Broadcast عمومی `public-booking:updates` متصل می‌شود.
- هر تغییر در نوبت‌ها، خدمات، تعطیلات، ساعات کاری یا تنظیمات، از طریق trigger دیتابیس یک اعلان فوری می‌فرستد.
- اعلان فقط نام جدول و نوع عملیات را شامل می‌شود؛ داده شخصی یا جزئیات نوبت در کانال عمومی قرار نمی‌گیرد.
- پس از دریافت اعلان، فرم اطلاعات واقعی را از API امن PHP/Edge Function دوباره می‌خواند.
- اپ Nobat از اشتراک Postgres Changes موجود خود برای دریافت تغییرات نوبت استفاده می‌کند.
- در زمان قطعی WebSocket، polling پشتیبان هر ۱۵ ثانیه فعال می‌شود و پس از اتصال مجدد متوقف خواهد شد.
- قبل از ثبت، Edge Function ظرفیت را دوباره از دیتابیس می‌خواند و RPC اتمیک مانع ثبت هم‌زمان روی یک بازه می‌شود.

برای فعال بودن این رفتار، Migration مربوط به Broadcast در مرحله ۱ باید روی همان پروژه Supabase اجرا شده باشد. در مرورگر فقط Project URL و Publishable Key استفاده می‌شوند؛ Service Role Key هرگز در مرورگر قرار نمی‌گیرد.

## ۷. نکات نگهداری

- رسیدهای محلی در `/.formphp-cpanel-private/receipts/` نگهداری می‌شوند؛ این مسیر نباید از وب قابل دسترسی باشد.
- نسخه Supabase برای نمایش در اپ لازم است؛ اپ فعلی با signed URL از Storage خصوصی `appointment-receipts` تصویر را می‌خواند.
- فایل‌های قدیمی هاست را با سیاست نگهداری و فضای دیسک cPanel مدیریت کنید.
- هیچ‌وقت Service Role Key را در Installer، config عمومی یا JavaScript قرار ندهید.

## محدودیت

این مخزن فقط فرم مشتری و نصب اتصال آن است. ساخت schema کامل Nobat، ایجاد کاربر مدیر، Deploy کردن Edge Function یا راه‌اندازی اپلیکیشن مدیریت را انجام نمی‌دهد. قبل از استفاده تجاری، تست زنده روی هاست و پروژه Supabase همان مشتری ضروری است.
