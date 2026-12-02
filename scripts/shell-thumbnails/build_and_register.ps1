param(
    [switch]$Unregister
)
$ErrorActionPreference = "Stop"

$clsid = "{C7B83E91-4F2A-4D8E-9A15-6E3B2C1D8F40}"
$thumbIid = "{E357FCCD-A995-4576-B01F-234630154E96}"
$installDir = Join-Path $env:LOCALAPPDATA "MarcialReader\Shell"
$dllPath = Join-Path $installDir "MarcialReaderThumbnails.dll"
$srcPath = Join-Path $PSScriptRoot "MarcialReaderThumbnails.cs"

$iconExe = "C:\Program Files\MarcialReader-F10-Candidato\MarcialReader.exe"
if (-not (Test-Path $iconExe)) {
    $altExe = Join-Path $env:LOCALAPPDATA "Programs\MarcialReader-F10-Candidato\MarcialReader.exe"
    if (Test-Path $altExe) { $iconExe = $altExe }
}
$typeOverlay = if (Test-Path $iconExe) { "`"$iconExe`",0" } else { "" }

if ($Unregister) {
    $keys = @(
        "HKCU:\Software\Classes\CLSID\$clsid",
        "HKCU:\Software\Classes\.pdf\ShellEx\$thumbIid",
        "HKCU:\Software\Classes\.epub\ShellEx\$thumbIid",
        "HKCU:\Software\Classes\MarcialReader.F10.PDF.Machine\ShellEx\$thumbIid",
        "HKCU:\Software\Classes\MarcialReader.F10.PDF.User\ShellEx\$thumbIid"
    )
    foreach ($k in $keys) {
        if (Test-Path $k) { Remove-Item -Path $k -Recurse -Force -ErrorAction SilentlyContinue }
    }
    Write-Host "Provider de miniaturas removido."
    exit 0
}

New-Item -ItemType Directory -Force -Path $installDir | Out-Null

# Copy pdfium.dll alongside the thumbnail provider so dllhost.exe always finds it.
$pdfiumCandidates = @(
    "C:\Program Files\MarcialReader-F10-Candidato\resources\app\saida\editor-f501\packages\pypdfium2_raw\pdfium.dll",
    (Join-Path $PSScriptRoot "..\..\saida\editor-f501\packages\pypdfium2_raw\pdfium.dll")
)
$pdfiumSrc = $pdfiumCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $pdfiumSrc) { throw "pdfium.dll nao encontrada." }
Copy-Item -Path $pdfiumSrc -Destination (Join-Path $installDir "pdfium.dll") -Force

$fw = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319"
$csc = Join-Path $fw "csc.exe"
if (-not (Test-Path $csc)) { throw "csc.exe x64 nao encontrado em $fw" }

& $csc /nologo /target:library /platform:x64 /optimize+ `
    /out:$dllPath `
    /reference:"$fw\System.Drawing.dll" `
    /reference:"$fw\System.IO.Compression.dll" `
    /reference:"$fw\System.Xml.dll" `
    $srcPath
if ($LASTEXITCODE -ne 0) { throw "Falha na compilacao de MarcialReaderThumbnails.dll" }

$codeBase = ([Uri]$dllPath).AbsoluteUri

# Register per-user COM InprocServer32 (no admin required)
$progIdName = "MarcialReader.ShellThumbnails.DocumentThumbnailProvider"
$clsidKey = "HKCU:\Software\Classes\CLSID\$clsid"
$inprocKey = "$clsidKey\InprocServer32"
$verKey = "$inprocKey\1.0.0.0"
$catKey = "$clsidKey\Implemented Categories\{62C8FE65-4EBB-45E7-B440-6E39B2CDBF29}"
$progKey = "HKCU:\Software\Classes\$progIdName\CLSID"
New-Item -Path $verKey, $catKey, "$clsidKey\ProgId", $progKey -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Classes\$progIdName" -Name "(Default)" -Value $progIdName
Set-ItemProperty -Path $progKey -Name "(Default)" -Value $clsid
Set-ItemProperty -Path $clsidKey -Name "(Default)" -Value $progIdName
Set-ItemProperty -Path "$clsidKey\ProgId" -Name "(Default)" -Value $progIdName
Set-ItemProperty -Path $clsidKey -Name "DisableProcessIsolation" -Value 0 -Type DWord
Set-ItemProperty -Path $inprocKey -Name "(Default)" -Value "mscoree.dll"
Set-ItemProperty -Path $inprocKey -Name "ThreadingModel" -Value "Both"
foreach ($k in @($inprocKey, $verKey)) {
    Set-ItemProperty -Path $k -Name "Class" -Value $progIdName
    Set-ItemProperty -Path $k -Name "Assembly" -Value "MarcialReaderThumbnails, Version=1.0.0.0, Culture=neutral, PublicKeyToken=null"
    Set-ItemProperty -Path $k -Name "RuntimeVersion" -Value "v4.0.30319"
    Set-ItemProperty -Path $k -Name "CodeBase" -Value $codeBase
}

# Register IThumbnailProvider for .pdf, .epub and MarcialReader ProgIDs
$targets = @(
    "HKCU:\Software\Classes\.pdf\ShellEx\$thumbIid",
    "HKCU:\Software\Classes\.epub\ShellEx\$thumbIid",
    "HKCU:\Software\Classes\MarcialReader.F10.PDF.Machine\ShellEx\$thumbIid",
    "HKCU:\Software\Classes\MarcialReader.F10.PDF.User\ShellEx\$thumbIid"
)
foreach ($t in $targets) {
    New-Item -Path $t -Force | Out-Null
    Set-ItemProperty -Path $t -Name "(Default)" -Value $clsid
}

# Show small MarcialReader app badge in the bottom-right corner of thumbnails
if ($typeOverlay) {
    foreach ($extKey in @("HKCU:\Software\Classes\.pdf", "HKCU:\Software\Classes\.epub", "HKCU:\Software\Classes\MarcialReader.F10.PDF.Machine", "HKCU:\Software\Classes\MarcialReader.F10.PDF.User")) {
        New-Item -Path $extKey -Force | Out-Null
        Set-ItemProperty -Path $extKey -Name "TypeOverlay" -Value $typeOverlay
        Set-ItemProperty -Path $extKey -Name "Treatment" -Value 2 -Type DWord
    }
}

# Notify Windows Explorer to refresh associations & thumbnail cache
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class ShellNotify {
    [DllImport("shell32.dll")]
    public static extern void SHChangeNotify(uint wEventId, uint uFlags, IntPtr dwItem1, IntPtr dwItem2);
}
"@
[ShellNotify]::SHChangeNotify(0x08000000, 0x0000, [IntPtr]::Zero, [IntPtr]::Zero)

Write-Host "OK: MarcialReaderThumbnails.dll compilado e registrado em $dllPath"
