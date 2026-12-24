# Host-only test of the speech session with synthetic offsets.
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\..\..\scripts\Use-ArmanD.ps1" -IfManaged
$gradleHome = if ($env:GRADLE_USER_HOME) { $env:GRADLE_USER_HOME } else { Join-Path $HOME '.gradle' }
$lib = Get-Item "$gradleHome\wrapper\dists\gradle-8.14.3-bin\*\gradle-8.14.3\lib" | Select-Object -First 1
if (!$lib) { throw 'Prepare the checked-in Gradle wrapper first.' }
$stdlib = Get-ChildItem $lib.FullName -Filter 'kotlin-stdlib-*.jar' | Select-Object -First 1
$classes = Join-Path $env:TEMP ('arman-speech-check-' + [guid]::NewGuid().ToString('N'))
$source = Join-Path $PSScriptRoot 'android\app\src\main\java\ai\arman\personal\SpeechSession.kt'
& java -Xmx320m -cp "$($lib.FullName)\*" org.jetbrains.kotlin.cli.jvm.K2JVMCompiler -no-stdlib -no-reflect -classpath $stdlib.FullName -d $classes $source "$PSScriptRoot\verification\SpeechSessionTest.kt"
if ($LASTEXITCODE) { throw 'Speech session test did not compile.' }
& java -cp "$classes;$($stdlib.FullName)" ai.arman.personal.SpeechSessionTestKt
if ($LASTEXITCODE) { throw 'Speech session test failed.' }
