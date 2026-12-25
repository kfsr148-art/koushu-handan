# get-node.ps1 -- download the official Node.js 22 LTS (win-x64) from nodejs.org, verify it with SHASUMS256.txt, and put node.exe in -Dest. ASCII only.
param([Parameter(Mandatory = $true)][string]$Dest)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$base = 'https://nodejs.org/dist/latest-v22.x/'
$tmp = Join-Path ([IO.Path]::GetTempPath()) ('koushu-node-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
try {
  $sums = Join-Path $tmp 'SHASUMS256.txt'
  Invoke-WebRequest -UseBasicParsing -Uri ($base + 'SHASUMS256.txt') -OutFile $sums
  $m = Select-String -Path $sums -Pattern '^([0-9a-f]{64})\s+(node-v22[0-9.]*-win-x64\.zip)\s*$' | Select-Object -First 1
  if (-not $m) { throw 'node win-x64 zip is not listed in SHASUMS256.txt' }
  $want = $m.Matches[0].Groups[1].Value; $name = $m.Matches[0].Groups[2].Value
  $zip = Join-Path $tmp $name
  Write-Host ('Downloading ' + $name + ' from nodejs.org ...')
  Invoke-WebRequest -UseBasicParsing -Uri ($base + $name) -OutFile $zip
  $got = (Get-FileHash -Algorithm SHA256 -Path $zip).Hash.ToLower()
  if ($got -ne $want) { throw 'SHA-256 does not match SHASUMS256.txt - not using the download' }
  Write-Host 'SHA-256 matches SHASUMS256.txt'
  Expand-Archive -Path $zip -DestinationPath $tmp -Force
  $exe = Join-Path $tmp (($name -replace '\.zip$', '') + '\node.exe')
  if (-not (Test-Path $exe)) { throw 'node.exe is not in the zip' }
  New-Item -ItemType Directory -Force -Path $Dest | Out-Null
  Copy-Item -Force $exe (Join-Path $Dest 'node.exe')
  Write-Host ('node.exe is ready: ' + $name)
} finally { Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue }
