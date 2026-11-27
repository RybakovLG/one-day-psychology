param(
    [Parameter(Mandatory)][string]$Jdk,
    [Parameter(Mandatory)][string]$AndroidJar,
    [Parameter(Mandatory)][string]$BuildTools,
    [string]$AdminConfig,
    [switch]$ReleasePreset,
    [string]$Python,
    [string]$Output = (Join-Path $PSScriptRoot 'one-day-psychology.apk')
)

$ErrorActionPreference = 'Stop'
if ($ReleasePreset -and $AdminConfig) { throw 'Выбери либо файл админ-панели, либо пресет релиза.' }
if (!$AdminConfig -and !$ReleasePreset) {
    $downloadPath = Join-Path ([Environment]::GetFolderPath('UserProfile')) 'Downloads'
    $candidates = Get-ChildItem -LiteralPath $PSScriptRoot, $downloadPath -File -Filter 'one-day-psychology-admin*.json' -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -match '^one-day-psychology-admin(?: \(\d+\))?\.json$' } |
        Sort-Object LastWriteTime -Descending
    $AdminConfig = $candidates | Select-Object -First 1 -ExpandProperty FullName
}
if ($AdminConfig) {
    $archive = Get-Content -LiteralPath $AdminConfig -Raw -Encoding UTF8 | ConvertFrom-Json
    $versions = @($archive.versions)
    $selected = @($versions | Where-Object { $_.id -eq $archive.active })
    if ($archive.schema -ne 1 -or $versions.Count -gt 3 -or $archive.active -notin 1..3 -or $selected.Count -ne 1) {
        throw 'В файле настроек должна быть выбрана одна из трёх версий.'
    }
    $selected = $selected[0]
    $profileName = $selected.name
} else {
    $releasePath = Join-Path $PSScriptRoot 'assets/experience-preset.js'
    $release = Get-Content -LiteralPath $releasePath -Raw -Encoding UTF8
    if ($release -notmatch '(?s)\bconst releaseExperience\s*=\s*(\{.*\})\s*;\s*$') {
        throw 'Профиль релиза ещё не задан. В админ-панели нажми «Сохранить для сборки».'
    }
    $selected = $Matches[1] | ConvertFrom-Json
    $profileName = 'Профиль релиза'
}
$appearance = $selected.appearance
if (!$selected.launch -or !$selected.camera -or @($appearance.colors).Count -ne 7 -or
    $appearance.format -notin @('avif', 'webp', 'jpg', 'png') -or
    $appearance.quality -lt 50 -or $appearance.quality -gt 100 -or
    $appearance.launcherIcon -notin @('28b', '28c') -or $appearance.aboutIcon -notin @('28b', '28c')) {
    throw 'В выбранной версии отсутствуют параметры запуска, камеры, цветов или изображений.'
}
$sdkWork = Join-Path $env:TEMP ("one-day-apk-" + [guid]::NewGuid().ToString('N'))
$sdkKeys = Join-Path $PSScriptRoot '.signing'
$classes = Join-Path $sdkWork 'classes'
$generated = Join-Path $sdkWork 'generated'
$runtimeAssets = Join-Path $sdkWork 'assets'
$keystore = Join-Path $sdkKeys 'personal-build.p12'
$outputPath = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Output)
$java = Join-Path $Jdk 'bin/java.exe'
$aapt = Join-Path $BuildTools 'aapt2.exe'
$signer = Join-Path $BuildTools 'lib/apksigner.jar'

function Invoke-Checked {
    param([string]$Program, [string[]]$Arguments)
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program exited with code $LASTEXITCODE" }
}

New-Item -ItemType Directory -Path $classes, $generated, $runtimeAssets, $sdkKeys -Force | Out-Null
try {
    $compiled = Join-Path $sdkWork 'resources.zip'
    $unsigned = Join-Path $sdkWork 'unsigned.apk'
    $classJar = Join-Path $sdkWork 'classes.jar'
    $dex = Join-Path $sdkWork 'classes.dex'
    $aligned = Join-Path $sdkWork 'aligned.apk'
    Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'assets') -Force |
        Where-Object { $_.Name -notmatch '^day-[1-7]\.(?:png|avif)$' -and $_.Name -ne 'experience-preset.js' } |
        Copy-Item -Destination $runtimeAssets -Recurse
    $preset = [ordered]@{ launch = $selected.launch; camera = $selected.camera; appearance = $appearance }
    $presetJson = $preset | ConvertTo-Json -Depth 12 -Compress
    [IO.File]::WriteAllText((Join-Path $runtimeAssets 'experience-preset.js'), "const releaseExperience = $presetJson;", [Text.UTF8Encoding]::new($false))
    $sourceAssets = Join-Path $PSScriptRoot 'assets'
    if ($appearance.format -eq 'png' -or ($appearance.format -eq 'avif' -and $appearance.quality -eq 80)) {
        foreach ($day in 1..7) {
            Copy-Item -LiteralPath (Join-Path $sourceAssets "day-$day.$($appearance.format)") -Destination $runtimeAssets
        }
    } else {
        if (!$Python) { $Python = (Get-Command python -ErrorAction Stop).Source }
        Invoke-Checked $Python @((Join-Path $PSScriptRoot 'preview/encode-illustrations.py'), $sourceAssets, $runtimeAssets, $appearance.format, [string]$appearance.quality)
    }
    $manifest = Join-Path $sdkWork 'AndroidManifest.xml'
    $manifestXml = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'AndroidManifest.xml') -Raw -Encoding UTF8
    [IO.File]::WriteAllText($manifest, $manifestXml.Replace('@mipmap/launcher_28c', "@mipmap/launcher_$($appearance.launcherIcon)"), [Text.UTF8Encoding]::new($false))
    Invoke-Checked $aapt @('compile', '--dir', (Join-Path $PSScriptRoot 'res'), '-o', $compiled)
    Invoke-Checked $aapt @('link', '-I', $AndroidJar, '--manifest', $manifest,
        '--java', $generated, '-A', $runtimeAssets, '-o', $unsigned, $compiled)
    $sourceFiles = @(Get-ChildItem -Path (Join-Path $PSScriptRoot 'src'), $generated -Recurse -Filter '*.java' |
        Select-Object -ExpandProperty FullName)
    Invoke-Checked (Join-Path $Jdk 'bin/javac.exe') (@('-encoding', 'UTF-8', '--release', '8', '-classpath',
        $AndroidJar, '-d', $classes) + $sourceFiles)
    Invoke-Checked (Join-Path $Jdk 'bin/jar.exe') @('cf', $classJar, '-C', $classes, '.')
    Invoke-Checked $java @('-cp', (Join-Path $BuildTools 'lib/d8.jar'), 'com.android.tools.r8.D8',
        '--lib', $AndroidJar, '--min-api', '26', '--output', $sdkWork, $classJar)
    Invoke-Checked (Join-Path $Jdk 'bin/jar.exe') @('uf', $unsigned, '-C', $sdkWork, (Split-Path $dex -Leaf))
    Invoke-Checked (Join-Path $BuildTools 'zipalign.exe') @('-f', '4', $unsigned, $aligned)
    if (!(Test-Path -LiteralPath $keystore)) {
        Invoke-Checked (Join-Path $Jdk 'bin/keytool.exe') @('-genkeypair', '-keystore', $keystore,
            '-storetype', 'PKCS12', '-storepass', 'android', '-keypass', 'android', '-alias', 'personal',
            '-keyalg', 'RSA', '-keysize', '2048', '-validity', '3650', '-dname', 'CN=One Day Psychology Personal Build')
    }
    Invoke-Checked $java @('-jar', $signer, 'sign', '--ks', $keystore, '--ks-key-alias', 'personal',
        '--ks-pass', 'pass:android', '--v4-signing-enabled', 'false', '--out', $outputPath, $aligned)
    Invoke-Checked $java @('-jar', $signer, 'verify', '--verbose', $outputPath)
    Write-Output ('Профиль сборки: ' + $profileName)
    Write-Output $outputPath
} finally {
    $resolved = (Resolve-Path -LiteralPath $sdkWork).Path
    $tempRoot = (Resolve-Path -LiteralPath $env:TEMP).Path.TrimEnd('\') + '\'
    if ($resolved.StartsWith($tempRoot + 'one-day-apk-', [StringComparison]::OrdinalIgnoreCase)) {
        Remove-Item -LiteralPath $resolved -Recurse -Force
    }
}
