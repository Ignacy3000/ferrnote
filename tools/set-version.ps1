# Ustawia wersję we wszystkich plikach na podstawie taga (np. v1.2.0) i zapisuje ją do version.txt.
param([string]$Ref = "")
$root = Split-Path $PSScriptRoot -Parent
if ($Ref -match '^v?(\d+\.\d+\.\d+)$') {
  $v = $Matches[1]
} else {
  $v = (Get-Content "$root/app/tauri.conf.json" -Raw | ConvertFrom-Json).version
}
foreach ($f in "app/Cargo.toml", "launcher/Cargo.toml") {
  $p = Join-Path $root $f
  $t = [IO.File]::ReadAllText($p) -replace '(?m)^version = ".*"', "version = `"$v`""
  [IO.File]::WriteAllText($p, $t)
}
foreach ($f in "app/tauri.conf.json", "launcher/tauri.conf.json") {
  $p = Join-Path $root $f
  $t = [IO.File]::ReadAllText($p) -replace '"version": ".*?"', "`"version`": `"$v`""
  [IO.File]::WriteAllText($p, $t)
}
[IO.File]::WriteAllText((Join-Path $root "version.txt"), $v)
Write-Host "Wersja: $v"
