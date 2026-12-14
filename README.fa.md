# فرم مشتری DataDate — نسخه سبک cPanel + Supabase

این مخزن فقط فرم عمومی مشتری و نصب‌کننده اتصال همان فرم را نگه می‌دارد؛ پنل مدیریت آرایشگاه، داشبورد مرکزی، Installer چندمشتری و Worker کلودفلر در این نسخه وجود ندارند.

## اجزای اصلی
- `index.html`: فرم مشتری با ظاهر واکنش‌گرا.
- `src/main.js` و `src/styles.css`: انتخاب خدمت، تاریخ، ساعت، پرداخت، رسید و پیگیری.
- `assets/`: فونت‌ها، آیکون‌ها، تصاویر و انیمیشن تأیید.
- `api/index.php`: API واسط PHP در همان دامنه cPanel.
- `installer/`: نصب‌کننده مرورگری برای ذخیره امن مشخصات اتصال.
- `/.formphp-cpanel-private/`: پوشه خصوصی خارج از public_html برای تنظیمات و آرشیو اصلی رسیدها.

## نصب و پیش‌نیاز
راهنمای کامل: [INSTALL.fa.md](INSTALL.fa.md)

- PHP 8.2+ با افزونه‌های cURL، JSON و Fileinfo
- HTTPS فعال
- پروژه Supabase همان آرایشگاه با Migrationهای نسخه پایدار Nobat و Edge Function عمومی `public-booking`
- نسخه Edge Function دارای actionهای `catalog`، `calendar`، `slots`، `book` و `lookup`
- Turnstile Site Key و Secret؛ Secret در Supabase Function Secrets با نام `TURNSTILE_SECRET_KEY`

## اتصال رسیدها
هنگام ثبت رزرو دارای بیعانه:
1. PHP تصویر را اعتبارسنجی می‌کند و نسخه اصلی را خارج از public_html روی هاست ذخیره می‌کند.
2. همان تصویر برای Edge Function ارسال می‌شود.
3. Edge Function آن را در Storage خصوصی Supabase با نام `appointment-receipts` نگه می‌دارد و ردیف `appointment_receipts` را ثبت می‌کند.
4. اپلیکیشن Nobat از همین Storage خصوصی Supabase لینک موقت می‌سازد و رسید را نمایش می‌دهد.

بنابراین فایل روی هاست هم آرشیو می‌شود و نسخه همگام Supabase برای نمایش در اپ باقی می‌ماند. اگر Storage خصوصی Supabase یا RPC ثبت رزرو درست تنظیم نشده باشد، رزرو دارای رسید موفق نمی‌شود.

## به‌روزرسانی ظرفیت و همگام‌سازی
- روزهای تعطیل هفتگی و تاریخ‌های تعطیل از Supabase دریافت می‌شوند.
- روزهای بدون ظرفیت در تقویم غیرفعال می‌شوند و ساعت‌های گذشته یا رزروشده قابل انتخاب نیستند.
- فرم از Supabase Realtime روی کانال عمومی `public-booking:updates` رویداد تغییر جدول‌ها را دریافت می‌کند؛ payload فقط نام جدول و نوع عملیات دارد و اطلاعات شخصی مشتری/نوبت را افشا نمی‌کند.
- با تغییر نوبت، خدمت، ساعات کاری، تعطیلات یا تنظیمات، فرم داده معتبر را از API PHP و Edge Function دوباره می‌خواند.
- اگر WebSocket/Realtime قطع شود، فرم polling پشتیبان دارد.
- ثبت نهایی باید ظرفیت را دوباره در سرور بررسی کند و از RPC اتمیک برای جلوگیری از رزرو هم‌زمان استفاده کند.

برای فعال‌سازی Broadcast، Migration زیر را از شاخه پایدار `solo-salon` مخزن Nobat روی همان پروژه Supabase اجرا کنید:
`supabase/migrations/20261209200604_public_booking_realtime_broadcast.sql`

مخزن اپلیکیشن:
https://github.com/amirsaeedidev/nobat_pwa_solo/tree/solo-salon

برای API تقویم نیز Edge Function نسخه جدید `public-booking` باید Deploy شده باشد. جزئیات نصب در [راهنمای فارسی](INSTALL.fa.md) آمده است.

## امنیت
- Service Role Key هرگز در مرورگر، Installer یا فایل تنظیمات cPanel قرار نمی‌گیرد.
- فقط Publishable Key عمومی برای فراخوانی Edge Function و اتصال Realtime استفاده می‌شود.
- فایل‌های رسید و config بیرون از webroot و با مجوز محدود نگهداری می‌شوند.
- Edge Function اعتبارسنجی Turnstile و کنترل نهایی ظرفیت را انجام می‌دهد.
- پس از نصب موفق، پوشه `installer` را حذف یا تغییرنام دهید.
- مقدار پیش‌فرض کد نصب را روی هاست با رمز تصادفی بلند جایگزین کنید؛ این رمز را در GitHub ذخیره نکنید.

## وضعیت انتشار
تست‌های نحوی PHP و JavaScript و تست‌های CI باید سبز باشند. تست زنده روی هاست cPanel و پروژه Supabase واقعی هر مشتری همچنان پیش‌نیاز انتشار عملیاتی است؛ پیش‌نمایش GitHub Pages از داده ساختگی استفاده می‌کند و رزرو واقعی ثبت نمی‌کند.
