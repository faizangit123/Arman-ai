$ErrorActionPreference = 'Stop'
& (Join-Path $PSScriptRoot '..\..\scripts\Use-ArmanD.ps1') -IfManaged
$root = (Resolve-Path "$PSScriptRoot/../..").Path
$toolsDir = Join-Path $root '.arman-android'
$output = New-Item "$toolsDir/voice-audio" -ItemType Directory -Force
$protoDir = if ($env:ANDROID_HOME) { "$env:ANDROID_HOME/emulator/lib" } else { "$toolsDir/sdk/emulator/lib" }
$priorPythonPath = $env:PYTHONPATH
try {
    $env:PYTHONPATH = "$toolsDir/voice-test-libs"
    python -m grpc_tools.protoc -I $protoDir -I "$env:PYTHONPATH/grpc_tools/_proto" "--python_out=$($output.FullName)" "--grpc_python_out=$($output.FullName)" "$protoDir/emulator_controller.proto"
    if ($LASTEXITCODE) { throw 'Install the isolated test dependencies as described in the installation guide.' }
} finally { $env:PYTHONPATH = $priorPythonPath }

Add-Type -AssemblyName System.Speech
$speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
$format = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000,[System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,[System.Speech.AudioFormat.AudioChannel]::Mono)
$phrases = @{
    start = 'Get me ready for my next meeting.'
    prefix = 'Get me ready for my next.'
    suffix = 'Meeting.'
    wake = 'Hey Arman.'
    location = 'Where is it?'
    mixedLocation = 'Aur, where is it?'
    readnotes = 'Read my notes.'
    interruptTime = 'What time is it?'
    question = 'What is the capital of France?'
    calendar = 'Open my calendar.'
    offer = 'What should we do next?'
    accept = 'Do that.'
    compose = 'Text Robin saying bring the folder.'
    revise = 'Change the message to bring the blue folder.'
    send = 'Send it.'
}
try {
    foreach ($entry in $phrases.GetEnumerator()) {
        $speaker.SetOutputToWaveFile((Join-Path $output.FullName ($entry.Key + '.wav')), $format)
        $speaker.Speak($entry.Value)
        $speaker.SetOutputToNull()
    }
} finally { $speaker.Dispose() }
