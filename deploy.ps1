param([string]$ApiHost)
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
if (!$ApiHost) { $ApiHost = Read-Host 'PythonAnywhere hostname (example: myname.pythonanywhere.com)' }
$ApiHost = $ApiHost.Trim().ToLowerInvariant() -replace '^https://','' -replace '/$',''
if ($ApiHost -notmatch '^[a-z0-9-]+(\.eu)?\.pythonanywhere\.com$') {
    throw 'Enter the exact hostname shown on your PythonAnywhere Web tab.'
}
npx.cmd --yes vercel whoami
if ($LASTEXITCODE -ne 0) {
    npx.cmd --yes vercel login
    if ($LASTEXITCODE -ne 0) { throw 'Sign in to Vercel to continue.' }
}
npx.cmd --yes vercel deploy --prod --build-env "RKIVE_API_ORIGIN=https://$ApiHost" --env "RKIVE_API_ORIGIN=https://$ApiHost"
if ($LASTEXITCODE -ne 0) { throw 'Vercel deployment failed.' }
Write-Host 'Use the stable production domain from Vercel Domains for the PythonAnywhere setup.'
