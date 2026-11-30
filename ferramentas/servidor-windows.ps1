# NIGHTFALL - servidor local para Windows (PowerShell 5.1+, ja incluso no Windows 10/11)
# Serve esta pasta em http://localhost:8080 SOMENTE para este computador. Nada sai da maquina.
# Use sempre a mesma porta: os dados do app ficam ligados ao endereco.
param([int]$Port = 8080)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path.TrimEnd('\') + '\'
$url  = "http://localhost:$Port/"

# Ja existe um NIGHTFALL rodando nessa porta? Entao so abre o navegador.
try {
  $r = Invoke-WebRequest -UseBasicParsing -Uri ($url + 'manifest.json') -TimeoutSec 2
  if ($r.Content -match 'NIGHTFALL') { Write-Host "NIGHTFALL ja esta rodando em $url"; Start-Process $url; exit 0 }
} catch { }

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($url)
try { $listener.Start() }
catch {
  Write-Host ""
  Write-Host "A porta $Port esta ocupada por outro programa." -ForegroundColor Yellow
  Write-Host "Feche o programa que usa a porta e tente de novo. Nao troque a porta: seus dados ficam ligados a http://localhost:$Port"
  exit 2
}

$mime = @{
  '.html' = 'text/html; charset=utf-8';        '.js'   = 'text/javascript; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8';         '.json' = 'application/json; charset=utf-8'
  '.svg'  = 'image/svg+xml';                   '.png'  = 'image/png'
  '.ico'  = 'image/x-icon';                    '.md'   = 'text/plain; charset=utf-8'
  '.txt'  = 'text/plain; charset=utf-8';       '.webmanifest' = 'application/manifest+json'
}

Write-Host ""
Write-Host "  NIGHTFALL rodando em $url" -ForegroundColor Green
Write-Host "  Deixe esta janela aberta enquanto usa o app. Para encerrar, feche a janela."
Write-Host ""
Start-Process $url

while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  $res = $ctx.Response
  try {
    $path = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)
    if ($path.EndsWith('/')) { $path = $path + 'index.html' }
    $rel  = $path.TrimStart('/').Replace('/', '\')
    $file = [IO.Path]::GetFullPath((Join-Path $root $rel))
    if ($file.StartsWith($root, [StringComparison]::OrdinalIgnoreCase) -and (Test-Path -LiteralPath $file -PathType Leaf)) {
      $ext = [IO.Path]::GetExtension($file).ToLower()
      if ($mime.ContainsKey($ext)) { $res.ContentType = $mime[$ext] } else { $res.ContentType = 'application/octet-stream' }
      $res.AddHeader('Cache-Control', 'no-cache')
      $bytes = [IO.File]::ReadAllBytes($file)
      $res.ContentLength64 = $bytes.Length
      if ($ctx.Request.HttpMethod -ne 'HEAD') { $res.OutputStream.Write($bytes, 0, $bytes.Length) }
    } else {
      $res.StatusCode = 404
      $b = [Text.Encoding]::UTF8.GetBytes('404 - nao encontrado')
      $res.OutputStream.Write($b, 0, $b.Length)
    }
  } catch {
    try { $res.StatusCode = 500 } catch { }
  } finally {
    try { $res.Close() } catch { }
  }
}
