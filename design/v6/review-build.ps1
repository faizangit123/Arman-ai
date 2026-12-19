# Private V7 review build, Windows x86_64 emulator only.
[CmdletBinding()]
param(
    [ValidateSet('full','shared','both')][string]$Edition='both',
    [string]$Project=(Resolve-Path (Join-Path $PSScriptRoot '../..')).Path,
    [string]$Cache,
    [string]$Output=(Join-Path $PSScriptRoot 'review-apks'),
    [switch]$SignOnly,
    [switch]$OfflineTripTest
)
$ErrorActionPreference='Stop'
& (Join-Path $PSScriptRoot '..\..\scripts\Use-ArmanD.ps1') -IfManaged
if ($env:ARMAN_BUILD_ROOT) {
    if ($Cache -and $Cache -ne $env:ARMAN_BUILD_ROOT) { throw 'Use the managed D drive build cache.' }
    $Cache = $env:ARMAN_BUILD_ROOT
} elseif (!$Cache) {
    $Cache = Join-Path $env:USERPROFILE '.arman-review-cache'
}
$Android=Join-Path $Project 'mobile\personal\android'
$env:JAVA_HOME=(Get-ChildItem "$Cache\toolchain" -Directory -Filter 'jdk-17*'|Select-Object -First 1).FullName
$env:ANDROID_HOME=Join-Path $Cache 'sdk'
$env:ANDROID_SDK_ROOT=$env:ANDROID_HOME
$env:GRADLE_USER_HOME=Join-Path $Cache 'gradle'
$env:TEMP=Join-Path $Cache 'tmp'
$env:TMP=$env:TEMP
$env:PATH="$env:JAVA_HOME\bin;$env:PATH"
$env:EXPO_NO_TELEMETRY='1'
$env:NODE_ENV='production'
$signer="$env:ANDROID_HOME\build-tools\36.0.0\apksigner.bat"
$key=Join-Path $env:USERPROFILE '.android\debug.keystore'
$model=Join-Path $Project '.arman-android\models\SmolLM2-360M-Instruct-Q4_K_M.gguf'
foreach($required in "$env:JAVA_HOME\bin\java.exe","$Android\gradlew.bat",$signer,$model,$key){
  if(!(Test-Path -LiteralPath $required)){throw "Missing $required"}
}
if((Get-FileHash $model).Hash -ne '2fa3f013dcdd7b99f9b237717fa0b12d75bbb89984cc1274be1471a465bac9c2'){throw 'Unexpected model checksum'}
# ENTRY_FILE overrides the normal Expo entry. Never publish the fixture into
# the review directory, including when reusing an existing unsigned output.
if($env:ENTRY_FILE){throw 'Clear the custom ENTRY_FILE before running review builds.'}
if($OfflineTripTest){
  if($Edition -ne 'shared' -or $SignOnly){throw 'Use a fresh Shared emulator build for the offline trip test.'}
  $Output=Join-Path $env:TEMP 'arman-trip-verification'
}
$variants=if($Edition -eq 'both'){'full','shared'}else{$Edition}
[string[]]$tasks=foreach($v in $variants){':app:assemble'+$v.Substring(0,1).ToUpper()+$v.Substring(1)+'Release'}
New-Item -ItemType Directory -Force $Output | Out-Null
$Output=(Resolve-Path -LiteralPath $Output).Path
Push-Location $Android
try{
  if($OfflineTripTest){$env:ENTRY_FILE='verification/checkoutEntry.tsx'}
  if(!$SignOnly){
    & .\gradlew.bat @tasks '-PreactNativeArchitectures=x86_64' --max-workers=3 --console=plain -I "$PSScriptRoot\review-cache.gradle"
    if($LASTEXITCODE){throw 'Gradle failed'}
  }
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  foreach($v in $variants){
    $unsigned=Join-Path $Android "app\build\outputs\apk\$v\release\app-$v-release-unsigned.apk"
    $out=Join-Path $Output "Arman-V7-$v-emulator.apk"
    if($OfflineTripTest){$out=Join-Path $Output 'OfflineTripTest.apk'}
    $map=Join-Path $Android "app\build\generated\sourcemaps\react\${v}Release\index.android.bundle.map"
    $fixtureBundled=[IO.File]::ReadAllText($map).Contains('checkoutEntry.tsx')
    if($fixtureBundled -ne [bool]$OfflineTripTest){throw 'Unexpected Metro entry. Rebuild before signing.'}
    if(!(Test-Path -LiteralPath $unsigned)){throw "Missing $unsigned"}
    $z=[IO.Compression.ZipFile]::OpenRead($unsigned)
    try{
      foreach($asset in 'assets/index.android.bundle','assets/arman6/stage.bin','assets/SmolLM2-360M-Instruct-Q4_K_M.gguf','lib/x86_64/libreactnative.so'){
        if(!$z.GetEntry($asset)){throw "Missing $asset"}
      }
    }finally{$z.Dispose()}
    & $signer sign --ks $key --ks-key-alias androiddebugkey --ks-pass pass:android --key-pass pass:android --out $out $unsigned
    if($LASTEXITCODE){throw "Signing failed for $v"}
    & $signer verify --verbose $out
    if($LASTEXITCODE){throw "Signature check failed for $v"}
    Get-FileHash -LiteralPath $out | Format-List Path,Hash
  }
}finally{
  if($OfflineTripTest){$env:ENTRY_FILE=$null}
  Pop-Location
}
