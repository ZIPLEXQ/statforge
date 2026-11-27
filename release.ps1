# Выпуск новой версии: .\release.ps1 1.1.0 "Что изменилось" "Ещё пункт"
# Меняет номер версии во всех местах, сбрасывает кэш файлов, делает коммит и отправляет на GitHub.
param(
  [Parameter(Mandatory = $true)][string]$Version,
  [Parameter(ValueFromRemainingArguments = $true)][string[]]$Notes
)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if ($Version -notmatch '^\d+\.\d+\.\d+$') { throw "Версия должна быть вида 1.2.3" }
$utf8 = New-Object Text.UTF8Encoding $false
function Edit-Text($path, $pattern, $replacement) {
  $t = [IO.File]::ReadAllText($path)
  $n = [regex]::Replace($t, $pattern, $replacement)
  [IO.File]::WriteAllText($path, $n, $utf8)
}
Edit-Text 'js/update.js' "const APP_VERSION = '[^']*';" "const APP_VERSION = '$Version';"
Edit-Text 'sw.js' "const VERSION = '[^']*';" "const VERSION = '$Version';"
Edit-Text 'index.html' '\?v=[\w.]+' "?v=$Version"
if (-not $Notes) { $Notes = @("Исправления и улучшения") }
$info = [ordered]@{ version = $Version; date = (Get-Date -Format 'yyyy-MM-dd'); notes = $Notes }
[IO.File]::WriteAllText((Join-Path $PSScriptRoot 'version.json'), ($info | ConvertTo-Json -Depth 3), $utf8)
git add -A
git commit -m "Версия $Version" -m ($Notes -join "`n")
git push
Write-Host "Готово: версия $Version отправлена. Сайт обновится через 1-2 минуты." -ForegroundColor Green
