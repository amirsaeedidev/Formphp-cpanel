<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, max-age=0');
header('X-Content-Type-Options: nosniff');
function reply(array $data,int $status=200): never { http_response_code($status); echo json_encode($data,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES); exit; }
function config(): array {
  $file=dirname(__DIR__,2).'/.formphp-cpanel-private/config.php';
  if(!is_file($file)) reply(['error'=>'form_not_configured'],503);
  $cfg=require $file; if(!is_array($cfg)) reply(['error'=>'form_not_configured'],503); return $cfg;
}
$action=basename(parse_url($_SERVER['REQUEST_URI']??'/',PHP_URL_PATH) ?: '');
if($action==='index.php')$action=(string)($_GET['action']??'');
$methods=['config'=>'GET','catalog'=>'GET','slots'=>'GET','book'=>'POST','lookup'=>'POST'];
if(!isset($methods[$action]))reply(['error'=>'not_found'],404);
$method=$_SERVER['REQUEST_METHOD']??'GET';
if($method!==$methods[$action])reply(['error'=>'method_not_allowed'],405);
$origin=$_SERVER['HTTP_ORIGIN']??'';$host=strtolower(explode(':',$_SERVER['HTTP_HOST']??'')[0]);
if($origin!==''){$p=parse_url($origin);if(!$p||strtolower((string)($p['host']??''))!==$host||($p['scheme']??'')!=='https')reply(['error'=>'origin_not_allowed'],403);}
$c=config();$url=rtrim((string)($c['supabase_url']??''),'/');$key=(string)($c['publishable_key']??'');$slug=(string)($c['booking_slug']??'');$site=(string)($c['turnstile_site_key']??'');
if(!filter_var($url,FILTER_VALIDATE_URL)||!str_starts_with($url,'https://')||(!str_starts_with($key,'sb_publishable_')&&!str_starts_with($key,'eyJ'))||!preg_match('/^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/i',$slug))reply(['error'=>'form_not_configured'],503);
if($action==='config')reply(['configured'=>$site!=='','turnstileSiteKey'=>$site]);
$body=null;if($method==='POST'){$raw=file_get_contents('php://input')?:'';if(strlen($raw)>7000000)reply(['error'=>'request_too_large'],413);$body=json_decode($raw,true);if(!is_array($body))reply(['error'=>'invalid_json'],400);if(empty($body['turnstile_token']))reply(['error'=>'human_verification_failed'],403);}
$q=['action'=>$action,'slug'=>$slug];
if($action==='slots'){$sid=(string)($_GET['service_id']??'');$date=(string)($_GET['date']??'');if(!preg_match('/^[0-9a-f-]{36}$/i',$sid)||!preg_match('/^\d{4}-\d{2}-\d{2}$/',$date))reply(['error'=>'invalid_request'],400);$q['service_id']=$sid;$q['date']=$date;}
if($action==='lookup'){$ref=strtoupper(trim((string)($body['reference']??'')));if(!preg_match('/^DT-[A-F0-9]{16}$/',$ref))reply(['error'=>'invalid_tracking_code'],400);$q['reference']=$ref;}
$headers=['apikey: '.$key,'Authorization: Bearer '.$key,'Accept: application/json'];if($action==='lookup')$headers[]='x-turnstile-token: '.(string)$body['turnstile_token'];if($body!==null)$headers[]='Content-Type: application/json';
$clientIp=(string)($_SERVER['REMOTE_ADDR']??'');if(filter_var($clientIp,FILTER_VALIDATE_IP))$headers[]='x-forwarded-for: '.$clientIp;
$upstreamMethod=$action==='lookup'?'GET':$method;
$ch=curl_init($url.'/functions/v1/public-booking?'.http_build_query($q));curl_setopt_array($ch,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_CONNECTTIMEOUT=>8,CURLOPT_TIMEOUT=>25,CURLOPT_HTTPHEADER=>$headers,CURLOPT_CUSTOMREQUEST=>$upstreamMethod]);if($action==='book')curl_setopt($ch,CURLOPT_POSTFIELDS,json_encode($body,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES));$out=curl_exec($ch);$status=(int)curl_getinfo($ch,CURLINFO_RESPONSE_CODE);curl_close($ch);if($out===false)reply(['error'=>'booking_service_unavailable'],502);http_response_code($status?:502);echo $out;
