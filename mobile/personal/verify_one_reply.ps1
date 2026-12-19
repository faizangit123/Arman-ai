# Host-only test of the production decision with a fake notification provider.
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\..\..\scripts\Use-ArmanD.ps1" -IfManaged
$gradleHome = if ($env:GRADLE_USER_HOME) { $env:GRADLE_USER_HOME } else { Join-Path $HOME '.gradle' }
$lib = Get-Item "$gradleHome\wrapper\dists\gradle-8.14.3-bin\*\gradle-8.14.3\lib" | Select-Object -First 1
if (!$lib) { throw 'Prepare the checked-in Gradle wrapper first.' }
$stdlib = Get-ChildItem $lib.FullName -Filter 'kotlin-stdlib-*.jar' | Select-Object -First 1
$classes = Join-Path $env:TEMP ('arman-reply-check-' + [guid]::NewGuid().ToString('N'))
$source = Join-Path $PSScriptRoot 'android\app\src\full\java\ai\arman\personal\OneReply.kt'
& java -Xmx320m -cp "$($lib.FullName)\*" org.jetbrains.kotlin.cli.jvm.K2JVMCompiler -no-stdlib -no-reflect -classpath $stdlib.FullName -d $classes $source "$PSScriptRoot\verification\OneReplyTest.kt"
if ($LASTEXITCODE) { throw 'Reply policy test did not compile.' }
& java -cp "$classes;$($stdlib.FullName)" ai.arman.personal.OneReplyTestKt
if ($LASTEXITCODE) { throw 'Reply policy test failed.' }
