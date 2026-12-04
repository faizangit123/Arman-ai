param([Parameter(Mandatory=$true)][string]$InputApk,[Parameter(Mandatory=$true)][string]$OutputApk,[switch]$Bundle)
$ErrorActionPreference='Stop'
$keyDir = Join-Path (Resolve-Path "$PSScriptRoot/../..") '.arman-signing'
New-Item -ItemType Directory -Force $keyDir | Out-Null
$store="$keyDir/arman.p12"
$credential="$keyDir/password.dpapi"
if (!(Test-Path $credential)) {
  if(Test-Path $store){throw 'Restore the original signing credentials before building an update.'}
  $secret = [Guid]::NewGuid().ToString('N') + [Guid]::NewGuid().ToString('N')
  ConvertTo-SecureString $secret -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -LiteralPath $credential
}
$secure=(Get-Content -Raw $credential).Trim() | ConvertTo-SecureString
$env:ARMAN_SIGN_PASSWORD=[Net.NetworkCredential]::new('',$secure).Password
try {
  if (!(Test-Path $store)) {
    & "$env:JAVA_HOME/bin/keytool.exe" -genkeypair -alias arman -keystore $store -storetype PKCS12 -storepass:env ARMAN_SIGN_PASSWORD -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=Arman Personal'
    if($LASTEXITCODE){throw 'Could not generate the personal signing key.'}
  }
  if($Bundle){
    $jarSigner="$env:JAVA_HOME/bin/jarsigner.exe"
    & $jarSigner -keystore $store -storepass:env ARMAN_SIGN_PASSWORD -signedjar $OutputApk $InputApk arman
    if($LASTEXITCODE){throw 'Play bundle signing failed.'}
    & $jarSigner -verify -strict -keystore $store -storepass:env ARMAN_SIGN_PASSWORD $OutputApk arman
    if($LASTEXITCODE){throw 'Play bundle signature verification failed.'}
    return
  }
  $signer=Get-ChildItem "$env:ANDROID_HOME/build-tools/*/apksigner.bat" | Sort-Object FullName -Descending | Select-Object -First 1
  & $signer.FullName sign --ks $store --ks-key-alias arman --ks-pass env:ARMAN_SIGN_PASSWORD --out $OutputApk $InputApk
  if($LASTEXITCODE){throw 'APK signing failed.'}
  & $signer.FullName verify --verbose --print-certs $OutputApk
  if($LASTEXITCODE){throw 'APK signature verification failed.'}
} finally {Remove-Item Env:ARMAN_SIGN_PASSWORD}
