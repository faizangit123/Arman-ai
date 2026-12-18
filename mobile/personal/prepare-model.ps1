$ErrorActionPreference = 'Stop'
& (Join-Path $PSScriptRoot '..\..\scripts\Use-ArmanD.ps1') -IfManaged
$modelDir = New-Item -ItemType Directory -Force "$PSScriptRoot/../../.arman-android/models"
$filename = 'SmolLM2-360M-Instruct-Q4_K_M.gguf'
$revision = '7be6f65f1db715fe5dc5a4634c0d459b4eed42ec'
$expected = '2fa3f013dcdd7b99f9b237717fa0b12d75bbb89984cc1274be1471a465bac9c2'
$model = Join-Path $modelDir.FullName $filename
if ((Test-Path $model) -and (Get-FileHash $model).Hash -eq $expected) { return }
$partial = "$model.download"
& curl.exe -fL --retry 2 --output $partial "https://huggingface.co/bartowski/SmolLM2-360M-Instruct-GGUF/resolve/$revision/$filename"
if ($LASTEXITCODE -or (Get-FileHash $partial).Hash -ne $expected) { throw 'Model download failed verification.' }
Move-Item -LiteralPath $partial -Destination $model -Force
