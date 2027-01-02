# Installa su Windows i programmi che servono a Dyadrr, a versioni fissate e con
# l'impronta controllata: ffmpeg e ffprobe, mkvtoolnix, dovi_tool. Lo usa la CI.
#
#   powershell -File scripts/install-windows-tools.ps1 <cartella dei programmi>
#
# ffmpeg resta sulla 6.1, quella della taratura (studio §13, §14.2).
param([Parameter(Mandatory = $true)][string]$Dir)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$tools = @(
  @{ Url = 'https://github.com/GyanD/codexffmpeg/releases/download/6.1.1/ffmpeg-6.1.1-essentials_build.zip'
     Sha = '742e32fc9f92681f9f254b925e1b613fdd8074ba40749d4879aefdb009b94cc5'
     Files = 'ffmpeg.exe', 'ffprobe.exe' },
  @{ Url = 'https://github.com/quietvoid/dovi_tool/releases/download/2.3.4/dovi_tool-2.3.4-x86_64-pc-windows-msvc.zip'
     Sha = '0d9733d311dfe49f9dca0c350f7e6d978182673d333c6f07f7365daf9e6c81eb'
     Files = @('dovi_tool.exe') },
  @{ Url = 'https://mkvtoolnix.download/windows/releases/92.0/mkvtoolnix-64-bit-92.0.zip'
     Sha = 'dbc9f15979df40ffee7023d197ac3ad8cea037903783bd31afc87542111ac423'
     Files = 'mkvmerge.exe', 'mkvextract.exe', 'mkvpropedit.exe', 'mkvinfo.exe' }
)

New-Item -ItemType Directory -Force $Dir | Out-Null
$temp = Join-Path ([IO.Path]::GetTempPath()) ([Guid]::NewGuid())
New-Item -ItemType Directory $temp | Out-Null
try {
  foreach ($tool in $tools) {
    $zip = Join-Path $temp 'tool.zip'
    Invoke-WebRequest -Uri $tool.Url -OutFile $zip -UseBasicParsing
    $sha = (Get-FileHash $zip -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($sha -ne $tool.Sha) { throw "$($tool.Url): SHA-256 $sha, expected $($tool.Sha)" }
    $out = Join-Path $temp 'out'
    Expand-Archive $zip $out
    foreach ($name in $tool.Files) {
      $file = Get-ChildItem $out -Recurse -Filter $name | Select-Object -First 1
      if (-not $file) { throw "$($tool.Url): $name is missing" }
      Copy-Item $file.FullName $Dir
    }
    Remove-Item $zip, $out -Recurse -Force
  }
} finally {
  Remove-Item $temp -Recurse -Force
}
Get-ChildItem $Dir -Filter *.exe | ForEach-Object { $_.Name }
