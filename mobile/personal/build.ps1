$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot/../..").Path
$toolsDir = Join-Path $root '.arman-android'
& "$PSScriptRoot/prepare-model.ps1"
if (!$env:JAVA_HOME) { $env:JAVA_HOME = (Get-ChildItem "$toolsDir/java" -Directory | Select-Object -First 1).FullName }
if (!$env:ANDROID_HOME) { $env:ANDROID_HOME = "$toolsDir/sdk" }
$env:NODE_ENV = 'production'
$env:GRADLE_USER_HOME = "$toolsDir/gradle"
$env:PATH = "$env:JAVA_HOME/bin;$env:PATH"
Push-Location "$PSScriptRoot/android"
try {
  .\gradlew.bat :app:assembleRelease --max-workers=3 --console=plain
  if ($LASTEXITCODE) { throw 'Gradle failed to build the Android APK.' }
  $out = New-Item -ItemType Directory -Force "$root/releases/android"
  & "$PSScriptRoot/sign.ps1" 'app/build/outputs/apk/release/app-release.apk' "$($out.FullName)/Arman-personal.apk"
} finally { Pop-Location }
