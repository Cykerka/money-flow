# Generates MONEY FLOW launcher assets (icon.png, adaptive-icon.png, splash-icon.png).
# Windows + .NET System.Drawing — no external deps. Run from the project root:
#   powershell -ExecutionPolicy Bypass -File scripts\make-icon.ps1

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$outDir = Join-Path $root 'apps\mobile\assets'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$gold   = [System.Drawing.Color]::FromArgb(242, 193, 78)
$gold2  = [System.Drawing.Color]::FromArgb(217, 154, 43)
$black  = [System.Drawing.Color]::FromArgb(11, 10, 8)
$ink    = [System.Drawing.Color]::FromArgb(26, 20, 7)
$white  = [System.Drawing.Color]::FromArgb(244, 239, 230)

function New-IconBitmap([int]$size, [bool]$withText, [float]$scale = 1.0) {
    $bmp = New-Object System.Drawing.Bitmap $size, $size
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAlias

    $g.Clear($black)

    # Rounded-rect background for the classic icon (adaptive uses full bleed).
    if ($withText) {
        $r = [float]($size * 0.18)
        $rect = New-Object System.Drawing.RectangleF 0, 0, $size, $size
        $path = New-Object System.Drawing.Drawing2D.GraphicsPath
        $path.AddArc($rect.X, $rect.Y, $r, $r, 180, 90)
        $path.AddArc($rect.Right - $r, $rect.Y, $r, $r, 270, 90)
        $path.AddArc($rect.Right - $r, $rect.Bottom - $r, $r, $r, 0, 90)
        $path.AddArc($rect.X, $rect.Bottom - $r, $r, $r, 90, 90)
        $path.CloseFigure()
        $g.FillPath((New-Object System.Drawing.SolidBrush $black), $path)
    }

    $s = $size / 1024.0 * $scale
    $cx = $size / 2.0
    $ringCy = 430 * $s
    $ringR = 230 * $s

    # Ring
    $pen = New-Object System.Drawing.Pen $gold, (34 * $s)
    $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $g.DrawEllipse($pen, ($cx - $ringR), ($ringCy - $ringR), (2 * $ringR), (2 * $ringR))

    # M polyline rising to the right
    $pts = @(
        (New-Object System.Drawing.PointF (330 * $s), (560 * $s)),
        (New-Object System.Drawing.PointF (330 * $s), (380 * $s)),
        (New-Object System.Drawing.PointF (410 * $s), (470 * $s)),
        (New-Object System.Drawing.PointF (490 * $s), (350 * $s)),
        (New-Object System.Drawing.PointF (570 * $s), (470 * $s)),
        (New-Object System.Drawing.PointF (650 * $s), (350 * $s)),
        (New-Object System.Drawing.PointF (650 * $s), (430 * $s))
    )
    $penM = New-Object System.Drawing.Pen $gold, (38 * $s)
    $penM.MiterLimit = 10
    $g.DrawLines($penM, $pts)

    # Arrow head
    $brush = New-Object System.Drawing.SolidBrush $gold
    $arrow = @(
        (New-Object System.Drawing.PointF (588 * $s), (282 * $s)),
        (New-Object System.Drawing.PointF (706 * $s), (282 * $s)),
        (New-Object System.Drawing.PointF (706 * $s), (400 * $s))
    )
    $g.FillPolygon($brush, $arrow)

    # Coin
    $coinR = 62 * $s
    $coinPen = New-Object System.Drawing.Pen $gold, (14 * $s)
    $g.DrawEllipse($coinPen, ($cx - $coinR), (500 * $s - $coinR), (2 * $coinR), (2 * $coinR))
    $fontCoin = New-Object System.Drawing.Font ('Arial', (56 * $s), [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
    $fmt = New-Object System.Drawing.StringFormat
    $fmt.Alignment = [System.Drawing.StringAlignment]::Center
    $fmt.LineAlignment = [System.Drawing.StringAlignment]::Center
    $coinRect = New-Object System.Drawing.RectangleF ($cx - $coinR), (500 * $s - $coinR), (2 * $coinR), (2 * $coinR)
    $g.DrawString('$', $fontCoin, $brush, $coinRect, $fmt)

    if ($withText) {
        $fontBig = New-Object System.Drawing.Font ('Arial', (112 * $s), [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
        $fmtC = New-Object System.Drawing.StringFormat
        $fmtC.Alignment = [System.Drawing.StringAlignment]::Center
        $goldBrush = New-Object System.Drawing.SolidBrush $gold
        $whiteBrush = New-Object System.Drawing.SolidBrush $white
        $g.DrawString('MONEY', $fontBig, $goldBrush, (New-Object System.Drawing.RectangleF 0, (700 * $s), $size, (120 * $s)), $fmtC)
        $g.DrawString('FLOW', $fontBig, $whiteBrush, (New-Object System.Drawing.RectangleF 0, (812 * $s), $size, (120 * $s)), $fmtC)
        $barBrush = New-Object System.Drawing.SolidBrush $gold
        $g.FillRectangle($barBrush, (424 * $s), (836 * $s), (10 * $s), (78 * $s))
    }

    $g.Dispose()
    return $bmp
}

# Classic launcher icon
$icon = New-IconBitmap 1024 $true 1.0
$icon.Save((Join-Path $outDir 'icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$icon.Dispose()

# Adaptive foreground: emblem only, more padding, full-bleed background
$adapt = New-IconBitmap 1024 $false 0.72
$adapt.Save((Join-Path $outDir 'adaptive-icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$adapt.Dispose()

# Splash
$splash = New-IconBitmap 1024 $true 0.9
$splash.Save((Join-Path $outDir 'splash-icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$splash.Dispose()

Write-Host "OK: icon.png, adaptive-icon.png, splash-icon.png -> $outDir"
