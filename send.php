<?php
// Olevy form endpoint. Private files live alongside public_html.
ini_set('display_errors', '0');
umask(0077);
header('Cache-Control: no-store');
header('Referrer-Policy: no-referrer');
header('X-Content-Type-Options: nosniff');
const OWNER = 'sakyrama@olevy.ai';
const BRIEF_LIST = 3;
$roundCli = PHP_SAPI==='cli' && ($argv[1]??'')==='--roundtable';
$crmCheck = PHP_SAPI==='cli' && ($argv[1]??'')==='--check-partner';
$root = ($roundCli || $crmCheck) ? __DIR__ : realpath($_SERVER['DOCUMENT_ROOT'] ?? '');
if (!$root || $root === '/') { http_response_code(500); exit; }
$home = dirname($root);
$dir = $home . '/olevy-private';
$key = trim(getenv('OLEVY_BREVO_KEY') ?: (string)@file_get_contents($home . '/olevy-brevo.key'));
function result($code, $message = '', $recorded = false) {
    http_response_code($code);
    header('Content-Type: application/json');
    echo json_encode(['ok'=>$code === 200, 'message'=>$message, 'recorded'=>$recorded]);
    exit;
}
function api($path, $data) {
    global $key;
    if (!$key || !function_exists('curl_init') || preg_match('/\s/', $key)) return false;
    $ch = curl_init('https://api.brevo.com/v3/' . $path);
    curl_setopt_array($ch, [

        CURLOPT_HTTPHEADER=>['api-key: '.$key,'Content-Type: application/json','Accept: application/json'],
        CURLOPT_RETURNTRANSFER=>true, CURLOPT_CONNECTTIMEOUT=>4, CURLOPT_TIMEOUT=>9
    ]);
    if ($data!==null) curl_setopt_array($ch,[CURLOPT_POST=>true,CURLOPT_POSTFIELDS=>json_encode($data)]);
    $response = curl_exec($ch);
    $status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    if ($response !== false && $status >= 200 && $status < 300) return json_decode($response,true) ?: true;
    if ($data===null && $status===404) return false;
    if ($data===null) $path="contact lookup";
    error_log("Olevy Brevo $path failed ($status)");
    return false;
}
function esc($s) { return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function mailToVisitor($to, $title, $body, $button = '', $url = '') {
    $link = $url ? '<p style="margin:30px 0"><a style="background:#142d32;color:white;padding:13px 20px;border-radius:8px;text-decoration:none" href="'.esc($url).'">'.esc($button).'</a></p>' : '';
    $html = '<!doctype html><html lang="en"><body style="background:#f7f6f0;margin:0;color:#142d32;font:16px/1.6 Poppins,Arial,sans-serif"><div style="max-width:580px;margin:auto;background:white"><div style="padding:22px 30px;background:#142d32;color:#dce8a6;font-weight:bold;letter-spacing:3px">OLEVY</div><div style="padding:30px"><h1 style="font-size:26px;line-height:1.25">'.esc($title).'</h1><p>'.nl2br(esc($body)).'</p>'.$link.'<p style="font-size:13px">Olevy · <a style="color:#142d32" href="https://www.olevy.ai/">olevy.ai</a></p></div></div></body></html>';
    return api('smtp/email', ['sender'=>['name'=>'Olevy','email'=>OWNER], 'to'=>[['email'=>$to]],
        'subject'=>$title,'htmlContent'=>$html,'textContent'=>$body.($url ? "\n\n$button: $url" : '')]);
}
function limited($id,$max,$window) {
    global $dir;
    $file = $dir.'/rate-'.hash('sha256',$id);
    $h = fopen($file,'c+');
    if (!$h || !flock($h,LOCK_EX)) return true;
    $hits = array_filter(explode(',',stream_get_contents($h)),function($v) use ($window){return (int)$v > time()-$window;});
    $blocked = count($hits) >= $max;
    if (!$blocked) {
        $hits[]=time(); rewind($h); ftruncate($h,0); fwrite($h,implode(',',$hits));
    }
    fclose($h); return $blocked;
}
function recordSuccess($lock) {
    if (!$lock) return;
    rewind($lock);
    if (fwrite($lock,(string)time()) === false || !fflush($lock)) error_log('Olevy duplicate marker failed');
    fclose($lock);
}
function partnerDeal($values) {
    $email=$values['Work email'];
    $contact=api('contacts/'.rawurlencode($email),null);
    if (!$contact) $contact=api('contacts',['email'=>$email,'attributes'=>['FIRSTNAME'=>$values['First name'],'LASTNAME'=>$values['Last name']]]);
    if (!$contact) return false;
    if (empty($contact['id'])) return false;
    // Do not overwrite existing contacts or add applicants to any marketing list.
    $name='Design partner | '.$values['Organization'].' | '.$values['First name'].' '.$values['Last name'].' | '.$values['Job title'];
    return api('crm/deals',['name'=>preg_replace('/\s+/u',' ',$name),'linkedContactsIds'=>[(int)$contact['id']]]);
}
function welcomeBrief($email) {
    global $dir;
    $h=fopen($dir.'/brief-welcome-'.hash('sha256',strtolower($email)),'c+');
    if (!$h || !flock($h,LOCK_EX)) return false;
    if (stream_get_contents($h)!=='') { fclose($h); return true; }
    $sent=mailToVisitor($email,'Welcome to The Olevy Brief',
        "Thanks for joining The Olevy Brief. We share practical ways to learn from hiring data and improve your next interview.\n\nStart with one question. When you last filled a role, did your interviews test the work the person actually had to do? Our first read shows how to compare the job requirements with the evidence your team collected.\n\nYou’re receiving this because you confirmed your subscription. Reply with unsubscribe to opt out.",
        'Read the hiring data article','https://www.olevy.ai/insights/hiring-data-and-hiring-decisions/');
    if ($sent) { fwrite($h,gmdate('c')); fflush($h); }
    fclose($h);
    return $sent;
}
function screen($heading,$body,$token='', $confirmed=false) {
    header('X-Robots-Tag: noindex');
    // The link review page and any request with a query string remain script-free.
    $track=$confirmed && ($_SERVER['REQUEST_URI'] ?? '')==='/send.php' && $_SERVER['REQUEST_METHOD']==='POST';
    $nonce=base64_encode(random_bytes(18));
    $analytics=$track ? "; script-src 'nonce-$nonce' https://www.googletagmanager.com; connect-src https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com" : '';
    header('Content-Type: text/html; charset=utf-8');
    header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'$analytics");
    echo '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>The Olevy Brief</title><body style="background:#f7f6f0;color:#142d32;font:18px/1.5 Arial,sans-serif;margin:12vh auto;padding:24px;max-width:560px"><b>THE OLEVY BRIEF</b><h1>'.esc($heading).'</h1><p>'.esc($body).'</p>';
    if ($track) {
        echo '<script nonce="'.esc($nonce).'">window.dataLayer=window.dataLayer||[];window.dataLayer.push({"gtm.start":Date.now(),event:"gtm.js"});function gtag(){dataLayer.push(arguments)}gtag("event","sign_up",{method:"newsletter",send_to:"G-GP9TZ4B1DM",page_location:"https://www.olevy.ai/newsletter/",page_referrer:""});</script><script async src="https://www.googletagmanager.com/gtm.js?id=GTM-KXWSNZLJ"></script>';
    }
    if ($token) echo '<form action="/send.php" method="post"><input type="hidden" name="confirm" value="'.esc($token).'"><button style="background:#142d32;color:white;padding:15px;border:0;border-radius:8px;font-size:18px">Confirm subscription</button></form>';
    echo '<p><a style="color:#142d32" href="/newsletter/">Visit The Olevy Brief</a></p></body></html>'; exit;
}
if (!is_dir($dir) && !@mkdir($dir,0700) && !is_dir($dir)) result(503);
const ROUND_START = 1799881200; // January 13, 2027, 18:00 Eastern
function roundMail($address,$stage) {
    global $dir;
    $email=strtolower(trim($address));
    $title=['invite'=>'You’re registered for the Olevy roundtable on January 13',
        'day'=>'Tomorrow at 6 PM Eastern | Olevy roundtable',
        'hour'=>'Today at 6 PM Eastern | Olevy roundtable'][$stage];
    $file=$dir.'/round-20270113-'.$stage.'-'.hash('sha256',$email);
    $h=fopen($file,'c+');
    if (!$h || !flock($h,LOCK_EX)) return false;
    if (stream_get_contents($h)!=='') { fclose($h); return true; }
    $body="When hiring expectations and business needs don’t align\n\nWednesday, January 13, 2027\n6:00–6:45 p.m. Eastern · Online\n\nBring an example of a role where the interview missed something important about the work. Please leave out candidate names and personal details.\n\nJoining link to follow. Reply to this email if you can no longer attend.";
    $ok=mailToVisitor($email,$title,$body,'Add to calendar (.ics)','https://www.olevy.ai/events/hiring-expectations/olevy-roundtable.ics');
    if ($ok) { fwrite($h,gmdate('c')); fflush($h); }
    fclose($h);
    return $ok;
}
function roundJob($now) {
    global $home,$dir;
    $start=ROUND_START;
    if ($now >= $start || !is_file($home.'/olevy-submissions.csv')) return;
    $h=fopen($home.'/olevy-submissions.csv','r');
    if (!$h || !flock($h,LOCK_SH)) exit(1);
    $people=[];
    while (($r=fgetcsv($h,0,',','"',''))!==false) {
        if (($r[1]??'')!=='/events/hiring-expectations/') continue;
        $when=strtotime($r[0]);
        if (!$when || $when>$now) continue;
        $email='';
        foreach (array_slice($r,2) as $cell)
            if (strpos($cell,'Work email: ')===0) $email=strtolower(trim(substr($cell,12)));
        if (filter_var($email,FILTER_VALIDATE_EMAIL)) $people[$email]=$when;
    }
    fclose($h);
    foreach ($people as $email=>$when) {
        if (is_file($dir.'/round-20270113-cancel-'.hash('sha256',$email))) continue;
        if (!roundMail($email,'invite')) { error_log('Olevy invitation pending'); continue; }
        foreach (['day'=>86400,'hour'=>3600] as $stage=>$offset) {
            $due=$start-$offset;
            if ($when<$due && $now>=$due && $now<$due+1800 && !roundMail($email,$stage))
                error_log('Olevy reminder pending');
        }
    }
}
// Operator-only smoke check after setting up the first Brevo pipeline.
if ($crmCheck) {
    $lock=fopen($dir.'/partner-check-sent','c+');
    if (!$lock || !flock($lock,LOCK_EX)) exit(1);
    if (stream_get_contents($lock)!=='') { echo "Test already recorded.\n"; exit; }
    $ok=partnerDeal(['Work email'=>OWNER,'Organization'=>'Olevy QA Test','First name'=>'Olevy','Last name'=>'Test','Job title'=>'Website Test']);
    if (!$ok) { echo "CRM check failed.\n"; exit(1); }
    recordSuccess($lock);
    echo "Test deal created.\n";
    exit;
}
if ($roundCli) { roundJob(time()); exit; }
$method = $_SERVER['REQUEST_METHOD'];
$token = $method === 'GET' ? ($_GET['confirm'] ?? null) : ($_POST['confirm'] ?? null);
if ($token !== null) {
    if (!is_string($token) || !preg_match('/^[a-f0-9]{64}$/D',$token)) result(400);
    $file=$dir.'/pending-'.hash('sha256',$token);
    $h=@fopen($file,'r+');
    if (!$h || !flock($h,LOCK_EX) || fstat($h)['mtime'] < time()-86400 || !($email=stream_get_contents($h)))
        screen('This link has expired or was already used.','If you still need to subscribe, request a new link.');
    if ($method === 'GET') screen('One last step','Confirm that you want to receive hiring insights and event updates from Olevy. You can unsubscribe at any time.',$token);
    if ($method !== 'POST') result(405);
    if (!api('contacts',['email'=>$email,'listIds'=>[BRIEF_LIST],'updateEnabled'=>true]))
        screen('Please try again','We couldn’t confirm your subscription. Reopen the link in your email to try again.');
    ftruncate($h,0); fclose($h); @unlink($file);
    if (!welcomeBrief($email)) error_log('Olevy welcome email failed.');
    screen('Subscription confirmed','Thank you for joining The Olevy Brief.','',true);
}
if ($method !== 'POST') result(405);
if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) result(415);
$d=json_decode(file_get_contents('php://input',false,null,0,20001),true);
if (!is_array($d) || !is_string($d['page']??null) || !is_array($d['fields']??null) || !empty($d['trap'])) result(400);
$page=preg_replace('~/index\.html$~','/',$d['page']);
$pages=[
'/newsletter/'=>'brief','/newsletter/inaugural-edition/'=>'brief','/insights/'=>'brief',
 '/events/'=>'brief','/events/hiring-expectations/'=>'event',
 '/design-partners/'=>'partner','/contact/'=>'contact','/research/hiring-alignment-study/'=>'study'];
$kind=$pages[$page]??'';
// Only published single-slug article pages with newsletter forms qualify.
if (!$kind && preg_match('~^/insights/[a-z0-9]+(?:-[a-z0-9]+)*/$~D',$page) && strlen($page)<200) {
    $article=$root.$page.'index.html';
    if (is_file($article) && strpos((string)@file_get_contents($article),'Subscribe to The Olevy Brief')!==false) $kind='brief';
}
if (!$kind || !$d['fields'] || count($d['fields'])>70) result(400);
if ($kind==='event' && time()>=ROUND_START) result(410,'Registration has closed for this roundtable.');
$values=[]; $row=[gmdate('c'),$page];
foreach ($d['fields'] as $field) {
    if (!is_array($field) || !is_string($field[0]??null) || !is_string($field[1]??null)) result(400);
    $label=trim($field[0]); $value=trim($field[1]);
    if (!$label || strlen($label)>600 || strlen($value)>6000 || preg_match('/[\r\n]/',$label)) result(400);
    $values[$label]=$value;
    $cell=$label.': '.$value;
    $row[]=preg_match('/^[=+\-@]/',$cell) ? "'".$cell : $cell;
}
$required=['brief'=>['Work email'],'contact'=>['Full name','Email address','What brings you to Olevy?','Your message'],
 'event'=>['First name','Last name','Work email','Organization','Job title'],
 'partner'=>['First name','Last name','Work email','Organization','Job title','Organization size','Annual hiring volume','Hiring challenge'],
 'study'=>['I agree to participate.']];
foreach ($required[$kind] as $label) if (($values[$label]??'')==='') result(422,'Please complete all required fields.');
$email=$values[$kind==='contact'?'Email address':'Work email']??'';
if ($kind!=='study' && (!filter_var($email,FILTER_VALIDATE_EMAIL)||strlen($email)>254)) result(422,'Check your email address.');
if (limited('ip:'.($_SERVER['REMOTE_ADDR']??''),20,600)) result(429,'Please wait before trying again.');
// Serialize retries. Anonymous study respondents can legitimately give identical answers.
$lock=null;
if ($kind!=='study') {
    $identity = $kind==='contact' ? 'Email address' : 'Work email';
    $values[$identity]=strtolower($email);
    ksort($values);
    $fingerprint = $kind==='brief' ? strtolower($email) : json_encode($values);
    $lock=fopen($dir.'/seen-'.hash('sha256',$kind.'|'.$fingerprint),'c+');
    if (!$lock || !flock($lock,LOCK_EX)) result(503);
    $previous=(int)stream_get_contents($lock);
    if ($previous > time()-($kind==='brief'?120:600)) {
        result(200,$kind==='brief'?'Check your inbox for the confirmation link we already sent.':'We already received this submission. No need to resubmit.');
    }
}
if ($kind!=='study' && limited('mail:'.strtolower($email),4,3600)) result(429,'Please wait before trying again.');
if (random_int(1,50)===1) foreach (glob($dir.'/*') ?: [] as $old)
    if (preg_match('~/(rate|pending|seen)-[a-f0-9]{64}$~D',$old) && filemtime($old)<time()-86400) @unlink($old);
if ($kind==='brief') {
    $token=bin2hex(random_bytes(32));
    $file=$dir.'/pending-'.hash('sha256',$token);
    if (!file_put_contents($file,$email,LOCK_EX)) result(503);
    if (!mailToVisitor($email,'Confirm your subscription to The Olevy Brief','Get practical ideas for improving interviews and learning from hiring outcomes. This link expires in 24 hours. If you didn’t request it, you can ignore this email.','Review subscription','https://www.olevy.ai/send.php?confirm='.$token)) {
        @unlink($file); result(503,'We couldn’t send a confirmation. Please try again later.');
    }
    recordSuccess($lock);
    result(200,'Check your inbox to confirm your subscription to The Olevy Brief.',true);
}
$h=fopen($home.'/olevy-submissions.csv','a');
if (!$h || !flock($h,LOCK_EX) || !fputcsv($h,$row,',','"','') || !fflush($h)) result(503);
fclose($h);
recordSuccess($lock);
if ($kind==='study') result(200,'Thank you. Your study response has been recorded.',true);
$messages=[
 'contact'=>['We received your message','Thanks for reaching out to Olevy. Our team will review your message and follow up by email.'],
 'partner'=>['We received your design partner application','Thank you for sharing your hiring priorities. We’ll review your application and follow up about next steps.']
];
if ($kind==='partner') {
    $synced=partnerDeal($values);
    $row[]=$synced?'Brevo CRM: deal created.':'Brevo sync failed. Follow up from this submission.';
    if (!$synced) error_log('Olevy CRM sync failed.');
}
$alert=mailToVisitor(OWNER,'Olevy website · '.$kind,implode("\n",$row));
if (!$alert) error_log('Olevy inbox alert failed. Check private submissions CSV.');
if ($kind==='event') {
    $sent=roundMail($email,'invite');
    result(200,$sent?'You’re registered for January 13 at 6 PM Eastern. Check your inbox for the calendar invitation.':'Your registration was saved. Your invitation is pending.',true);
}
$receipt=mailToVisitor($email,$messages[$kind][0],$messages[$kind][1]);
result(200,$receipt?'Thank you. We received your submission.':'Your submission was saved, but we couldn’t send your confirmation. No need to resubmit.',true);
