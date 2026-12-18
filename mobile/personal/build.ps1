param([ValidateSet('Full','Shared','Both')][string]$Edition='Full',[switch]$PlayBundle,[string]$OutputDirectory,[switch]$Offline)
$ErrorActionPreference = 'Stop'
& (Join-Path $PSScriptRoot '..\..\scripts\Use-ArmanD.ps1') -IfManaged
$root = (Resolve-Path "$PSScriptRoot/../..").Path
$toolsDir = Join-Path $root '.arman-android'
& "$PSScriptRoot/prepare-model.ps1"
if (!$env:JAVA_HOME) { $env:JAVA_HOME = (Get-ChildItem "$toolsDir/java" -Directory | Select-Object -First 1).FullName }
if (!$env:ANDROID_HOME) { $env:ANDROID_HOME = "$toolsDir/sdk" }
$env:NODE_ENV = 'production'
if (!$env:ARMAN_BUILD_ROOT) { $env:GRADLE_USER_HOME = "$toolsDir/gradle" }
$env:PATH = "$env:JAVA_HOME/bin;$env:PATH"
if (!$OutputDirectory) { $OutputDirectory = "$root/releases/android" }
$OutputDirectory = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputDirectory)
Push-Location "$PSScriptRoot/android"
try {
  $variants=if($Edition -eq 'Both'){@('Shared','Full')}else{@($Edition)}
  $tasks=@(foreach($variant in $variants){":app:assemble${variant}Release"})
  if($PlayBundle){$tasks+=':app:bundleFullRelease'}
  if($Offline){$tasks+='--offline'}
  .\gradlew.bat @tasks --max-workers=3 --console=plain
  if ($LASTEXITCODE) { throw 'Gradle failed to build the Android release.' }
  $out = New-Item -ItemType Directory -Force $OutputDirectory
  foreach($variant in $variants){
    $name=$variant.ToLowerInvariant()
    $target=if($name -eq 'shared'){'Arman-share.apk'}else{'Arman-personal.apk'}
    & "$PSScriptRoot/sign.ps1" "app/build/outputs/apk/$name/release/app-$name-release-unsigned.apk" "$($out.FullName)/$target"
  }
  if($PlayBundle){
    & "$PSScriptRoot/sign.ps1" 'app/build/outputs/bundle/fullRelease/app-full-release.aab' "$($out.FullName)/Arman-full.aab" -Bundle
  }
} finally { Pop-Location }
