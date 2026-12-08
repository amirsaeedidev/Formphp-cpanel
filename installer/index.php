<?php
declare(strict_types=1);
session_start();
$home=dirname(__DIR__,2);$dir=$home.'/.formphp-cpanel-private';$file=$dir.'/config.php';
$keyFile=__DIR__.'/INSTALLER-KEY.php';$installKey=is_file($keyFile)?(string)require $keyFile:'';
$error='';$done=false;
if($_SERVER['REQUEST_METHOD']==='POST'){
 $posted=(string)($_POST['installer_key']??'');
 if($installKey===''||str_starts_with($installKey,'CHANGE-THIS-')||!hash_equals($installKey,$posted))$error='کد نصب معتبر نیست؛ ابتدا INSTALLER-KEY.php را تغییر دهید.';
 elseif(!hash_equals((string)($_SESSION['csrf']??''),(string)($_POST['csrf']??'')))$error='نشست معتبر نیست؛ صفحه را تازه‌سازی کنید.';
 else{
  $url=rtrim(trim((string)($_POST['supabase_url']??'')),'/');$pub=trim((string)($_POST['publishable_key']??''));$slug=trim((string)($_POST['booking_slug']??''));$site=trim((string)($_POST['turnstile_site_key']??''));
  if(!filter_var($url,FILTER_VALIDATE_URL)||!str_starts_with($url,'https://')||(!str_starts_with($pub,'sb_publishable_')&&!str_starts_with($pub,'eyJ'))||!preg_match('/^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/i',$slug)||$site==='')$error='مقادیر واردشده معتبر نیستند.';
  elseif(!is_dir($dir)&&!mkdir($dir,0700,true))$error='ساخت پوشه خصوصی خارج از public_html ممکن نشد.';
  else{$data="<?php\nreturn ".var_export(['supabase_url'=>$url,'publishable_key'=>$pub,'booking_slug'=>$slug,'turnstile_site_key'=>$site],true).";\n";$tmp=$file.'.tmp';if(file_put_contents($tmp,$data,LOCK_EX)===false||!rename($tmp,$file))$error='ذخیره تنظیمات انجام نشد.';else{@chmod($dir,0700);@chmod($file,0600);$done=true;}}
 }
}
$_SESSION['csrf']=bin2hex(random_bytes(24));
?><!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>نصب فرم رزرو</title><style>body{font-family:Tahoma,sans-serif;background:#f7f3f5;padding:24px;color:#29232a}.box{max-width:560px;margin:6vh auto;background:white;padding:28px;border-radius:20px;box-shadow:0 12px 40px #0001}label{display:block;margin:16px 0 7px}input{width:100%;box-sizing:border-box;padding:13px;border:1px solid #ddd;border-radius:10px;font:inherit}button{margin-top:22px;padding:13px 22px;background:#a64d72;color:white;border:0;border-radius:12px;font:inherit}.muted{color:#666;line-height:2;font-size:13px}.error{color:#b42318}.ok{color:#087443}</style><div class="box"><h2>راه‌اندازی فرم رزرو</h2><p class="muted">اطلاعات اتصال خارج از public_html ذخیره می‌شود. فقط Publishable Key را وارد کنید؛ Service Role Key ممنوع است.</p><?php if($error):?><p class="error"><?=htmlspecialchars($error,ENT_QUOTES,'UTF-8')?></p><?php endif;?><?php if($done):?><p class="ok">تنظیمات ذخیره شد. اکنون اتصال فرم را آزمایش کنید و پوشه installer را حذف یا تغییرنام دهید.</p><?php else:?><form method="post"><input type="hidden" name="csrf" value="<?=htmlspecialchars($_SESSION['csrf'],ENT_QUOTES,'UTF-8')?>"><label>کد نصب</label><input type="password" name="installer_key" required><label>Supabase URL</label><input type="url" name="supabase_url" placeholder="https://project.supabase.co" required><label>Publishable Key</label><input name="publishable_key" required><label>Booking Slug</label><input name="booking_slug" required><label>Turnstile Site Key</label><input name="turnstile_site_key" required><button>ذخیره تنظیمات</button></form><?php endif;?></div></html>
