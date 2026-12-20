Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$outDir = Join-Path $root 'resources'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

function New-NunuIcon {
  param([int]$Size, [string]$OutFile, [bool]$Transparent = $false)

  $bmp = New-Object System.Drawing.Bitmap($Size, $Size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.Clear([System.Drawing.Color]::Transparent)

  $s = [single]($Size / 512.0)
  $cx = [single]($Size / 2.0)
  $cy = [single]($Size / 2.0)

  if (-not $Transparent) {
    $r = [single](118 * $s)
    $shape = New-Object System.Drawing.Drawing2D.GraphicsPath
    $shape.AddArc(0, 0, $r * 2, $r * 2, 180, 90)
    $shape.AddArc($Size - $r * 2, 0, $r * 2, $r * 2, 270, 90)
    $shape.AddArc($Size - $r * 2, $Size - $r * 2, $r * 2, $r * 2, 0, 90)
    $shape.AddArc(0, $Size - $r * 2, $r * 2, $r * 2, 90, 90)
    $shape.CloseFigure()
    $bg = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 4, 7, 15))
    $g.FillPath($bg, $shape)
  }

  $glow = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(60, 34, 211, 238))
  $g.FillEllipse($glow, $cx - 150 * $s, $cy - 150 * $s, 300 * $s, 300 * $s)

  $ring = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 34, 211, 238), [single](14 * $s))
  $g.DrawEllipse($ring, $cx - 132 * $s, $cy - 132 * $s, 264 * $s, 264 * $s)

  $dash = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(210, 125, 211, 252), [single](9 * $s))
  $dash.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $dash.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  for ($i = 0; $i -lt 6; $i++) {
    $start = $i * 60 + 12
    $g.DrawArc($dash, $cx - 100 * $s, $cy - 100 * $s, 200 * $s, 200 * $s, $start, 30)
  }

  $inner = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 224, 247, 255))
  $g.FillEllipse($inner, $cx - 48 * $s, $cy - 48 * $s, 96 * $s, 96 * $s)
  $core = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 8, 145, 178))
  $g.FillEllipse($core, $cx - 26 * $s, $cy - 26 * $s, 52 * $s, 52 * $s)

  $g.Dispose()
  $bmp.Save($OutFile, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}

New-NunuIcon -Size 512 -OutFile (Join-Path $outDir 'icon.png')
New-NunuIcon -Size 32 -OutFile (Join-Path $outDir 'tray.png') -Transparent $true
$icoPng = Join-Path $env:TEMP 'nunu-icon-256.png'
New-NunuIcon -Size 256 -OutFile $icoPng

# ICO container with one PNG-compressed 256x256 image:
# 6-byte ICONDIR + 16-byte ICONDIRENTRY (256x256, 32bpp) + PNG payload at offset 22.
$png = [System.IO.File]::ReadAllBytes($icoPng)
$ico = New-Object byte[] (22 + $png.Length)
$header = [byte[]](0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 32, 0)
[Array]::Copy($header, 0, $ico, 0, $header.Length)
[Array]::Copy([BitConverter]::GetBytes([uint32]$png.Length), 0, $ico, 14, 4)
[Array]::Copy([BitConverter]::GetBytes([uint32]22), 0, $ico, 18, 4)
[Array]::Copy($png, 0, $ico, 22, $png.Length)
[System.IO.File]::WriteAllBytes((Join-Path $outDir 'icon.ico'), $ico)

Get-ChildItem $outDir | ForEach-Object { "{0} {1} bytes" -f $_.Name, $_.Length }
