<?php
// Saves every form submission to a file ABOVE the public folder, and emails you if $to is set.
$to = 'Sakyrama@olevy.ai'; // your email address
header('Content-Type: application/json');
function stop($code) { http_response_code($code); echo '{"ok":false}'; exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') stop(405);
if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) stop(415);
$raw = file_get_contents('php://input', false, null, 0, 20001);
$d = strlen($raw) <= 20000 ? json_decode($raw, true) : null;
if (empty($d['fields']) || !is_array($d['fields'])) stop(400);
$clean = function ($v) { $v = is_string($v) ? trim($v) : ''; return preg_match('/^[=+\-@]/', $v) ? "'" . $v : $v; };
$row = [date('c'), $clean($d['page'] ?? '')];
foreach ($d['fields'] as $f) $row[] = $clean($f[0] ?? '') . ': ' . $clean($f[1] ?? '');
$file = dirname($_SERVER['DOCUMENT_ROOT']) . '/olevy-submissions.csv';
$h = fopen($file, 'a');
if (!$h || !fputcsv($h, $row, ',', '"', '')) stop(500);
fclose($h);
if ($to) @mail($to, 'New Olevy website submission', implode("\n", $row));
echo '{"ok":true}';
