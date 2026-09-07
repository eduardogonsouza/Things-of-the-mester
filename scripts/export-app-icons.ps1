$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$projectRoot = Split-Path $PSScriptRoot -Parent
$sourcePath = Join-Path $projectRoot 'public\images\mester-dragon-royal-concept.png'
$source = [System.Drawing.Image]::FromFile($sourcePath)
$exports = @(
  @{ Size = 1024; File = 'app-icon-1024.png' },
  @{ Size = 512; File = 'app-icon-512.png' },
  @{ Size = 192; File = 'app-icon-192.png' },
  @{ Size = 180; File = 'apple-touch-icon.png' },
  @{ Size = 32; File = 'favicon-32.png' }
)

try {
  foreach ($export in $exports) {
    $size = $export.Size
    $bitmap = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    try {
      # iOS home-screen icons require an opaque background.
      if ($export.File -eq 'apple-touch-icon.png') {
        $graphics.Clear([System.Drawing.Color]::FromArgb(255, 16, 16, 21))
      } else {
        $graphics.Clear([System.Drawing.Color]::Transparent)
      }
      $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
      $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
      $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
      $graphics.DrawImage($source, 0, 0, $size, $size)
      $target = Join-Path $projectRoot ('public\' + $export.File)
      $bitmap.Save($target, [System.Drawing.Imaging.ImageFormat]::Png)
      Write-Output "$($export.File): ${size}x${size}"
    } finally {
      $graphics.Dispose()
      $bitmap.Dispose()
    }
  }
} finally {
  $source.Dispose()
}

# Embed the PNG so SVG files also work when loaded through an <img> tag.
$iconBytes = [System.IO.File]::ReadAllBytes((Join-Path $projectRoot 'public\apple-touch-icon.png'))
$iconData = [Convert]::ToBase64String($iconBytes)
$svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180" width="180" height="180"><image href="data:image/png;base64,' + $iconData + '" width="180" height="180" /></svg>'
[System.IO.File]::WriteAllText((Join-Path $projectRoot 'public\apple-touch-icon.svg'), $svg)

$ogPath = Join-Path $projectRoot 'public\og-image.svg'
$og = [System.IO.File]::ReadAllText($ogPath)
$logoBytes = [System.IO.File]::ReadAllBytes((Join-Path $projectRoot 'public\app-icon-192.png'))
$logoData = [Convert]::ToBase64String($logoBytes)
$logo = '<image id="mester-logo" x="82" y="130" width="96" height="96" href="data:image/png;base64,' + $logoData + '" />'
$og = [regex]::Replace($og, '<rect x="90" y="150" width="64"[^>]*/>\s*<rect x="90" y="150" width="32"[^>]*/>', $logo)
$og = [regex]::Replace($og, '<image id="mester-logo"[^>]*/>', $logo)
[System.IO.File]::WriteAllText($ogPath, $og)
