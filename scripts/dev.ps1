# Starts everything for local work: database, cache, API and website. Press Ctrl+C to stop.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $root 'backend'
$frontend = Join-Path $root 'frontend'

function Invoke-Step([string]$Command, [string[]]$Arguments) {
    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) { throw "Failed: $Command $Arguments" }
}

if (-not (Test-Path "$backend\.env")) { Copy-Item "$backend\.env.example" "$backend\.env" }
if (-not (Test-Path "$frontend\.env.local")) { Copy-Item "$frontend\.env.example" "$frontend\.env.local" }

Invoke-Step docker @('compose', '-f', "$root\docker-compose.yml", 'up', '-d', '--wait')
Invoke-Step uv @('sync', '--directory', $backend)
Invoke-Step uv @('run', '--directory', $backend, 'alembic', 'upgrade', 'head')
if (-not (Test-Path "$frontend\node_modules")) { Invoke-Step npm @('--prefix', $frontend, 'ci') }

Write-Host "`nWebsite:  http://localhost:3000`nAPI docs: http://127.0.0.1:8000/docs`n" -ForegroundColor Green

$api = Start-Process uv -NoNewWindow -PassThru -WorkingDirectory $backend -ArgumentList `
    'run', 'uvicorn', 'app.main:create_app', '--factory', '--reload'
try {
    npm --prefix $frontend run dev
}
finally {
    # Stops the API and the reloader processes it started.
    taskkill /T /F /PID $api.Id 2>$null | Out-Null
}
