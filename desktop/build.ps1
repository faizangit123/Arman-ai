param([string]$OutputDirectory)
$ErrorActionPreference = 'Stop'
& (Join-Path $PSScriptRoot '..\scripts\Use-ArmanD.ps1') -IfManaged
$root = Split-Path $PSScriptRoot -Parent
if ($OutputDirectory) {
  $OutputDirectory = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputDirectory)
}
$runtime = Join-Path $PSScriptRoot 'build/runtime'
function Check-Exit { if ($LASTEXITCODE -ne 0) { throw "Build command failed ($LASTEXITCODE)" } }
New-Item -ItemType Directory -Path $runtime -Force | Out-Null
Push-Location $root
try {
  uv python install 3.11 --install-dir "$PSScriptRoot/build/interpreters"
  Check-Exit
  $python = Get-ChildItem "$PSScriptRoot/build/interpreters" -Filter python.exe -Recurse | Select-Object -First 1
  if (!$python) { throw 'Portable Python was not installed.' }
  New-Item -ItemType Directory -Path "$runtime/python" -Force | Out-Null
  Copy-Item "$($python.Directory.FullName)/*" "$runtime/python" -Recurse -Force
  uv export --project backend --locked --no-dev --no-emit-project --extra excel-desktop --extra voice --output-file "$PSScriptRoot/build/requirements.txt" | Out-Null
  Check-Exit
  uv pip install --python "$runtime/python/python.exe" --target "$runtime/python/Lib/site-packages" -r "$PSScriptRoot/build/requirements.txt"
  Check-Exit
  $backend = New-Item -ItemType Directory -Path "$runtime/backend" -Force
  foreach ($item in @('api','core','skills','migrations','mobile_web','__init__.py','main.py','alembic.ini','.env.example','setup_gemini.py')) {
    Copy-Item -LiteralPath "backend/$item" -Destination $backend.FullName -Recurse -Force
  }
  Copy-Item "$PSScriptRoot/server.py" $runtime -Force
  $env:VITE_API_URL = 'same-origin'
  $env:VITE_WS_URL = ''
  npm.cmd --prefix frontend run build
  Check-Exit
  Push-Location $PSScriptRoot
  try {
    npm.cmd ci --no-fund --no-audit
    Check-Exit
    node node_modules/electron/install.js
    Check-Exit
    $electronDist=(Resolve-Path 'node_modules/electron/dist').Path
    $options = @("--win", "nsis", "--x64", "-c.electronDist=$electronDist")
    if ($OutputDirectory) { $options += "-c.directories.output=$OutputDirectory" }
    npx.cmd --no-install electron-builder @options
    Check-Exit
  } finally { Pop-Location }
} finally { Pop-Location }
