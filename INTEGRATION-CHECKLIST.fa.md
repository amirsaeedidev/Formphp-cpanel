# چک‌لیست اتصال فرم مشتری cPanel به Supabase

## پیش از نصب
- [ ] هاست PHP 8.2+ و افزونه‌های cURL، JSON و Fileinfo فعال دارد.
- [ ] مقدار `post_max_size` حداقل 8M و `memory_limit` حداقل 128M است.
- [ ] دامنه HTTPS فعال است.
- [ ] Migrationهای لازم Nobat، جدول appointment_receipts و RPCهای رزرو اجرا شده‌اند.
- [ ] Edge Function با نام `public-booking` از شاخه `cloudflare-form-integration` Deploy شده است.
- [ ] نسخه Edge Function شامل action جدید `calendar` و کنترل `max_per_day` است.
- [ ] Migration `20261209010000_public_booking_realtime_broadcast.sql` از شاخه `cloudflare-form-integration` اجرا شده است.
- [ ] سرویس Supabase Realtime در پروژه فعال است.
- [ ] Secret با نام `TURNSTILE_SECRET_KEY` در Supabase Function Secrets تنظیم شده است.
- [ ] Storage خصوصی `appointment-receipts` فعال است.
- [ ] دامنه فرم در Turnstile مجاز است و Site Key آماده است.
- [ ] مقدار `installer/INSTALLER-KEY.php` روی سرور به یک راز تصادفی اختصاصی تغییر داده شده است.

## پس از نصب
- [ ] Installer اتصال واقعی به `public-booking?action=catalog` را تأیید کرده است.
- [ ] تنظیمات در `/.formphp-cpanel-private/config.php` خارج از webroot ساخته شده‌اند.
- [ ] پوشه خصوصی `receipts` با دسترسی محدود ساخته شده است.
- [ ] مسیر `/api/config` مقدار configured=true برمی‌گرداند.
- [ ] فهرست خدمات از `/api/catalog` بارگذاری می‌شود.
- [ ] روزهای تعطیل و روزهای بدون ظرفیت در `/api/calendar` غیرفعال می‌شوند.
- [ ] ساعت‌های آزاد از `/api/slots` دریافت می‌شوند.
- [ ] Turnstile روی دامنه واقعی نمایش داده می‌شود.
- [ ] یک رزرو آزمایشی بدون بیعانه در Supabase ثبت می‌شود.
- [ ] یک رزرو دارای بیعانه ثبت می‌شود.
- [ ] فایل رسید اصلی در پوشه خصوصی cPanel ذخیره می‌شود.
- [ ] نسخه رسید در Storage خصوصی Supabase و ردیف `appointment_receipts` ثبت می‌شود.
- [ ] رسید در اپلیکیشن Nobat قابل مشاهده است.
- [ ] کد پیگیری با `/api/lookup` بررسی می‌شود.
- [ ] در Network مرورگر، اتصال WebSocket به Supabase Realtime با وضعیت SUBSCRIBED برقرار می‌شود.
- [ ] پوشه installer پس از نصب حذف یا تغییرنام داده شده است.

## تست‌های رفتاری
- [ ] رزرو جدید از فرم پس از ثبت در دیتابیس، به‌صورت زنده در اپ Nobat ظاهر می‌شود.
- [ ] رزرو/لغو/تغییر ساعت از اپ، بلافاصله ظرفیت فرم را به‌روزرسانی می‌کند.
- [ ] تغییر تعطیلی، ساعات کاری، خدمات و تنظیمات از اپ بلافاصله در فرم منعکس می‌شود.
- [ ] قطع WebSocket باعث فعال‌شدن polling پشتیبان می‌شود و پس از اتصال مجدد polling متوقف می‌شود.
- [ ] ساعت‌های گذشته غیرقابل انتخاب‌اند.
- [ ] دو درخواست هم‌زمان برای یک بازه فقط یک رزرو موفق ایجاد می‌کنند.
- [ ] محدودیت تعداد نوبت روزانه خدمت رعایت می‌شود.

## موارد نیازمند تست روی محیط واقعی
- [ ] خطاهای شبکه و timeout روی هاست مشتری
- [ ] پر بودن فضای دیسک cPanel و رفتار آرشیو رسید
- [ ] اجرای Turnstile روی دامنه نهایی
- [ ] نمایش تصاویر گالری و موقعیت مکانی
- [ ] سازگاری با مسیر نصب در زیرپوشه؛ نصب در ریشه دامنه توصیه می‌شود.

این چک‌لیست جایگزین تست واقعی روی حساب Supabase و هاست cPanel نیست.
