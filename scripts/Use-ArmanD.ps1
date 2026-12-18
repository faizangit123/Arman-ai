# Run in the shell that will invoke package managers, adb or Gradle.
# & works too since environment changes live in this process.
[CmdletBinding()]
param([switch]$IfManaged)
if ($IfManaged -and !$env:ARMAN_BUILD_ROOT -and
    $PSScriptRoot -notlike 'D:\Projects\Arman-AI-V6\*' -and
    $PSScriptRoot -notlike "$env:USERPROFILE\Projects\Arman-AI-V6\*") { return }
& {
    $ErrorActionPreference = 'Stop'
    $projectPath = Split-Path -Parent $PSScriptRoot
    $work = 'D:\AV7-build'
    if ($env:OS -ne 'Windows_NT' -or !(Test-Path -LiteralPath 'D:\' -PathType Container)) {
        throw 'Arman Windows storage needs drive D. Do not fall back to the system drive.'
    }

    function Confirm-ArmanDPath([string]$Path) {
        $current = [IO.Path]::GetFullPath($Path)
        if ($current -notmatch '^[dD]:\\') { throw "Expected a path on drive D, got $Path" }
        while ($current.Length -gt 3) {
            if (Test-Path -LiteralPath $current) {
                $item = Get-Item -LiteralPath $current -Force
                if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
                    throw "Check the storage target before using this linked folder: $current"
                }
            }
            $current = Split-Path -Parent $current
        }
    }

    # The original Codex project may still enter through the old directory junction.
    $project = Get-Item -LiteralPath $projectPath -Force
    if ($project.LinkType -eq 'Junction') { $projectPath = @($project.Target)[0] }
    Confirm-ArmanDPath $projectPath
    Confirm-ArmanDPath $work
    $options = Join-Path $projectPath 'mobile\personal\android\local.properties'
    if (Test-Path -LiteralPath $options) {
        foreach ($line in (Get-Content -LiteralPath $options)) {
            if ($line -match '^\s*(?:sdk|ndk|cmake)\.dir\s*=\s*(.*)$') {
                $resolved = $Matches[1].Replace('\:', ':').Replace('\\','\')
                if ($resolved -notmatch '^D:[\\/]') { throw "Check the toolchain path in $options" }
            }
        }
    }
    $cache = "$work\cache"
    $settings = [ordered]@{
        ARMAN_BUILD_ROOT = $work
        ANDROID_HOME = "$work\sdk"
        ANDROID_SDK_ROOT = "$work\sdk"
        ANDROID_AVD_HOME = "$work\avd"
        ANDROID_EMULATOR_HOME = "$work\emulator-home"
        GRADLE_USER_HOME = "$work\gradle"
        KOTLIN_DATA_DIR = "$cache\kotlin"
        TEMP = "$work\tmp"
        TMP = "$work\tmp"
        TMPDIR = "$work\tmp"
        XDG_CACHE_HOME = "$cache\xdg"
        NPM_CONFIG_CACHE = "$cache\npm"
        npm_package_config_node_gyp_devdir = "$cache\node-gyp"
        YARN_CACHE_FOLDER = "$cache\yarn"
        COREPACK_HOME = "$cache\corepack"
        EXPO_HOME = "$cache\expo"
        ELECTRON_CACHE = "$cache\electron"
        ELECTRON_BUILDER_CACHE = "$cache\electron-builder"
        PLAYWRIGHT_BROWSERS_PATH = "$cache\ms-playwright"
        PUPPETEER_CACHE_DIR = "$cache\puppeteer"
        UV_CACHE_DIR = "$cache\uv"
        UV_PYTHON_INSTALL_DIR = "$work\python"
        UV_TOOL_DIR = "$work\uv-tools"
        PIP_CACHE_DIR = "$cache\pip"
        PYTHONPYCACHEPREFIX = "$cache\pycache"
        HF_HOME = "$cache\huggingface"
        HF_HUB_CACHE = "$cache\huggingface\hub"
        HF_XET_CACHE = "$cache\huggingface\xet"
        TORCH_HOME = "$cache\torch"
        OLLAMA_MODELS = "$cache\ollama"
    }
    foreach ($path in ($settings.Values | Sort-Object -Unique)) {
        Confirm-ArmanDPath $path
        if ($path -in @($settings.TEMP, $cache, $settings.ANDROID_EMULATOR_HOME)) {
            [void][IO.Directory]::CreateDirectory($path)
        }
    }
    foreach ($relative in @('.arman-android', '.arman-android\models', 'backend\.venv',
            'frontend\node_modules', 'desktop\node_modules', 'mobile\personal\node_modules',
            'mobile\personal\android\.gradle', 'mobile\personal\android\app\build')) {
        Confirm-ArmanDPath (Join-Path $projectPath $relative)
    }
    foreach ($key in $settings.Keys) {
        [Environment]::SetEnvironmentVariable($key, $settings[$key], 'Process')
    }
    $jdk = Get-ChildItem "$work\toolchain" -Directory -Filter 'jdk-17*' -ErrorAction SilentlyContinue |
        Where-Object { Test-Path -LiteralPath "$($_.FullName)\bin\java.exe" } |
        Sort-Object LastWriteTime -Descending | Select-Object -First 1
    $bins = @("$work\sdk\platform-tools", "$work\sdk\emulator", "$work\sdk\cmdline-tools\latest\bin")
    if ($jdk) {
        Confirm-ArmanDPath $jdk.FullName
        $env:JAVA_HOME = $jdk.FullName
        $bins = @("$env:JAVA_HOME\bin") + $bins
    }
    $env:Path = (($bins + ($env:Path -split ';')) | Select-Object -Unique) -join ';'
    $env:EXPO_NO_TELEMETRY = '1'
}
