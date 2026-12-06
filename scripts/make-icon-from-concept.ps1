# Generates MONEY FLOW launcher/splash assets from the user's concept art.
# Extracts the golden emblem, crushes the concept's tile background to brand
# black and rebuilds a clean icon (emblem + wordmark).
# Run from the project root:
#   powershell -ExecutionPolicy Bypass -File scripts\make-icon-from-concept.ps1

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class MfImage {
    // Darkens the concept tile background to brand black so the extracted
    // emblem sits on an invisible background. Bright gold/silver is kept.
    public static Bitmap CrushDark(Bitmap src, int brandGray, int low, int high) {
        int w = src.Width, h = src.Height;
        Bitmap dst = new Bitmap(w, h, PixelFormat.Format32bppArgb);
        using (Graphics g = Graphics.FromImage(dst)) { g.DrawImage(src, 0, 0, w, h); }
        BitmapData d = dst.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int stride = d.Stride;
        int n = Math.Abs(stride) * h;
        byte[] buf = new byte[n];
        Marshal.Copy(d.Scan0, buf, 0, n);

        for (int y = 0; y < h; y++) {
            int row = y * stride;
            for (int x = 0; x < w; x++) {
                int off = row + x * 4;
                int b = buf[off], g = buf[off + 1], r = buf[off + 2];
                int m = Math.Max(r, Math.Max(g, b));
                double t;
                if (m <= low) t = 0.0;
                else if (m >= high) t = 1.0;
                else t = (m - low) / (double)(high - low);
                buf[off] = (byte)(brandGray + (b - brandGray) * t);
                buf[off + 1] = (byte)(brandGray + (g - brandGray) * t);
                buf[off + 2] = (byte)(brandGray + (r - brandGray) * t);
                buf[off + 3] = 255;
            }
        }

        Marshal.Copy(buf, 0, d.Scan0, n);
        dst.UnlockBits(d);
        return dst;
    }
}
"@

$root = Split-Path -Parent $PSScriptRoot
$assets = Join-Path $root 'apps\mobile\assets'
$concept = Join-Path $assets 'icon-concept.jpg'
if (-not (Test-Path $concept)) { throw "Concept image not found: $concept" }

# Emblem crop inside the concept tile (no checkerboard in this area).
$emblemRect = [System.Drawing.Rectangle]::new(282, 166, 464, 452)

$black = [System.Drawing.Color]::FromArgb(5, 5, 5)
$gold = [System.Drawing.Color]::FromArgb(242, 193, 78)
$white = [System.Drawing.Color]::FromArgb(244, 239, 230)

function New-Canvas([int]$size, [System.Drawing.Color]$background) {
    $bmp = New-Object System.Drawing.Bitmap $size, $size
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAlias
    $g.Clear($background)
    return @($bmp, $g)
}

function Draw-Scaled($g, $src, [int]$targetW, [int]$centerX, [int]$centerY) {
    $h = [int]($src.Height * ($targetW / $src.Width))
    $x = [int]($centerX - $targetW / 2)
    $y = [int]($centerY - $h / 2)
    $g.DrawImage($src, (New-Object System.Drawing.Rectangle $x, $y, $targetW, $h))
}

function New-EmblemMaster($src) {
    $crop = New-Object System.Drawing.Bitmap $emblemRect.Width, $emblemRect.Height
    $cg = [System.Drawing.Graphics]::FromImage($crop)
    $cg.DrawImage($src, (New-Object System.Drawing.Rectangle 0, 0, $emblemRect.Width, $emblemRect.Height), $emblemRect, [System.Drawing.GraphicsUnit]::Pixel)
    $cg.Dispose()
    $clean = [MfImage]::CrushDark($crop, 5, 42, 82)
    $crop.Dispose()
    return $clean
}

function New-BrandIcon($emblem, [int]$size) {
    $pair = New-Canvas $size $black
    $g = $pair[1]
    $u = $size / 1024.0

    # Golden 3D emblem, upper part.
    Draw-Scaled $g $emblem ([int](600 * $u)) ([int](512 * $u)) ([int](390 * $u))

    # Wordmark.
    $fontMoney = New-Object System.Drawing.Font 'Arial', ([float](116 * $u)), ([System.Drawing.FontStyle]::Bold)
    $fontFlow = New-Object System.Drawing.Font 'Arial', ([float](116 * $u)), ([System.Drawing.FontStyle]::Bold)
    $sf = New-Object System.Drawing.StringFormat
    $sf.Alignment = [System.Drawing.StringAlignment]::Center
    $sf.LineAlignment = [System.Drawing.StringAlignment]::Center

    $rectMoney = New-Object System.Drawing.RectangleF 0, ([float](700 * $u)), $size, ([float](125 * $u))
    $rectFlow = New-Object System.Drawing.RectangleF ([float](20 * $u)), ([float](820 * $u)), ([float]($size - 20 * $u)), ([float](125 * $u))
    $brushGold = New-Object System.Drawing.SolidBrush $gold
    $brushWhite = New-Object System.Drawing.SolidBrush $white
    $g.DrawString('MONEY', $fontMoney, $brushGold, $rectMoney, $sf)
    $g.DrawString('FLOW', $fontFlow, $brushWhite, $rectFlow, $sf)

    # Small vertical gold rule before FLOW.
    $barBrush = New-Object System.Drawing.SolidBrush $gold
    $g.FillRectangle($barBrush, [float](286 * $u), [float](842 * $u), [float](8 * $u), [float](66 * $u))

    $brushGold.Dispose(); $brushWhite.Dispose(); $barBrush.Dispose()
    $fontMoney.Dispose(); $fontFlow.Dispose(); $sf.Dispose()
    $g.Dispose()
    return $pair[0]
}

function Save-Png($bmp, [string]$path) {
    $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
}

$src = [System.Drawing.Image]::FromFile($concept)
try {
    $emblem = New-EmblemMaster $src

    Save-Png (New-BrandIcon $emblem 1024) (Join-Path $assets 'icon.png')
    Save-Png (New-BrandIcon $emblem 1024) (Join-Path $assets 'splash-icon.png')

    # Adaptive foreground: emblem only on the brand black, inside the safe zone.
    $pair = New-Canvas 1024 $black
    Draw-Scaled $pair[1] $emblem 620 512 512
    $pair[1].Dispose()
    Save-Png $pair[0] (Join-Path $assets 'adaptive-icon.png')

    # Android mipmaps (prebuild already generated the folders).
    $res = Join-Path $root 'apps\mobile\android\app\src\main\res'
    if (Test-Path $res) {
        $densities = @{ 'mdpi' = 48; 'hdpi' = 72; 'xhdpi' = 96; 'xxhdpi' = 144; 'xxxhdpi' = 192 }
        foreach ($d in $densities.Keys) {
            $size = $densities[$d]
            $dir = Join-Path $res "mipmap-$d"
            if (-not (Test-Path $dir)) { continue }
            Get-ChildItem $dir -Filter 'ic_launcher*' -File | Remove-Item -Force

            Save-Png (New-BrandIcon $emblem $size) (Join-Path $dir 'ic_launcher.png')

            # Round variant: emblem only on black.
            $pair = New-Canvas $size $black
            Draw-Scaled $pair[1] $emblem ([int]($size * 0.80)) ([int]($size / 2)) ([int]($size / 2))
            $pair[1].Dispose()
            Save-Png $pair[0] (Join-Path $dir 'ic_launcher_round.png')

            # Adaptive foreground (108dp layer).
            $fgSize = [int]($size * 2.25)
            $pair = New-Canvas $fgSize $black
            Draw-Scaled $pair[1] $emblem ([int]($fgSize * 0.62)) ([int]($fgSize / 2)) ([int]($fgSize / 2))
            $pair[1].Dispose()
            Save-Png $pair[0] (Join-Path $dir 'ic_launcher_foreground.png')

            # Splash logo.
            $splashSize = [int]($size * 6)
            $drawable = Join-Path $res "drawable-$d"
            if (Test-Path $drawable) {
                Get-ChildItem $drawable -Filter 'splashscreen_logo*' -File | Remove-Item -Force
                Save-Png (New-BrandIcon $emblem $splashSize) (Join-Path $drawable 'splashscreen_logo.png')
            }
        }
        Write-Output "Android mipmaps updated in $res"
    }

    $emblem.Dispose()
}
finally {
    $src.Dispose()
}

Write-Output 'MONEY FLOW icon assets generated.'
