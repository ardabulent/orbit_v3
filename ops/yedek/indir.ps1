# Gece yedeklerini kurum sahibinin bilgisayarina indirir (M1, 2026-12-13).
# Tarif ve kararlar: ops/yedek/README.md - "Bilgisayara indirme".
#
# Windows zamanlanmis gorevi "ORBIT yedek indirme" her gun ve oturum acilinca
# calistirir (kurulum: ops/yedek/indirmeyi-kur.ps1). Ne yapar:
#   1. GitHub'daki suresi dolmamis `orbit-yedek-*` eserlerini listeler.
#   2. Bilgisayarda olmayani indirir; tek bir .gpg dosyasi var ve 1 KB'tan
#      buyukse "dogrulandi" sayar.
#   3. Bilgisayarda dogrulanmis ve 3 gunden eski olan eseri GitHub'dan siler.
#      Son uc gunun yedegi iki yerde birden durur.
#   4. Bilgisayarda 90 gunden eski yedekleri siler.
# Yedekler sifreli kalir; bu betik gizli anahtara dokunmaz ve hicbir yedegi acmaz.
#
# Gereken: GitHub CLI (gh) kurulu ve `gh auth login` yapilmis.

param(
  [string]$Hedef = (Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'ORBIT-yedek'),
  [string]$Depo = 'ardabulent/orbit_v3',
  [int]$GitHubdaTutGun = 3,
  [int]$BilgisayardaTutGun = 90
)

$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force -Path $Hedef | Out-Null
$gunluk = Join-Path $Hedef 'indir.log'

function Yaz([string]$metin) {
  $satir = '{0:yyyy-MM-dd HH:mm:ss}  {1}' -f (Get-Date), $metin
  Add-Content -Path $gunluk -Value $satir -Encoding UTF8
  Write-Output $satir
}

function Gpg-Dosyasi([string]$klasor) {
  if (-not (Test-Path $klasor)) { return $null }
  $dosyalar = @(Get-ChildItem -Path $klasor -Filter '*.gpg' -File)
  if ($dosyalar.Count -ne 1) { return $null }
  if ($dosyalar[0].Length -lt 1024) { return $null }
  return $dosyalar[0]
}

try {
  if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    throw 'GitHub CLI (gh) bulunamadi.'
  }

  $satirlar = gh api --paginate "repos/$Depo/actions/artifacts?per_page=100" `
    --jq '.artifacts[] | [.id, .name, .created_at, .workflow_run.id, .expired] | @tsv'
  if ($LASTEXITCODE -ne 0) { throw "GitHub'dan yedek listesi alinamadi (gh cikis kodu $LASTEXITCODE)." }
  # Suzme burada: Windows PowerShell 5.1 jq ifadesindeki tirnaklari gh'ye iletirken siliyor.
  $satirlar = @($satirlar | Where-Object { $_ -match "^\d+`torbit-yedek-[^`t]+`t[^`t]+`t\d+`tfalse$" })

  $indirilen = 0; $silinen = 0; $hata = 0
  foreach ($satir in @($satirlar | Where-Object { $_ })) {
    $id, $ad, $tarih, $kosu, $null = $satir -split "`t"
    $klasor = Join-Path $Hedef $ad

    if (-not (Gpg-Dosyasi $klasor)) {
      if (Test-Path $klasor) { Remove-Item -Recurse -Force $klasor }
      gh run download $kosu --repo $Depo --name $ad --dir $klasor | Out-Null
      $dosya = Gpg-Dosyasi $klasor
      if ($LASTEXITCODE -ne 0 -or -not $dosya) {
        Yaz "HATA  $ad indirilemedi ya da dogrulanamadi; GitHub kopyasina dokunulmadi."
        $hata++
        continue
      }
      Yaz "indi  $ad  $($dosya.Name)  $([math]::Round($dosya.Length / 1KB)) KB"
      $indirilen++
    }

    $yas = (Get-Date) - [datetime]::Parse($tarih).ToLocalTime()
    if ($yas.TotalDays -gt $GitHubdaTutGun) {
      gh api -X DELETE "repos/$Depo/actions/artifacts/$id" | Out-Null
      if ($LASTEXITCODE -eq 0) {
        Yaz "sil   $ad GitHub'dan silindi ($([math]::Floor($yas.TotalDays)) gunluk, bilgisayarda dogrulandi)"
        $silinen++
      } else {
        Yaz "HATA  $ad GitHub'dan silinemedi."
        $hata++
      }
    }
  }

  # Bilgisayardaki eski yedekler: tarih yedek dosyasinin adindan okunur
  # (orbit-yedek-YYYYMMDD-HHMM.tar.gz.gpg), indirme gununden degil.
  $sinir = (Get-Date).AddDays(-$BilgisayardaTutGun)
  foreach ($klasor in Get-ChildItem -Path $Hedef -Directory -Filter 'orbit-yedek-*') {
    $dosya = Gpg-Dosyasi $klasor.FullName
    if (-not $dosya) { continue }
    if ($dosya.Name -match 'orbit-yedek-(\d{8})-\d{4}') {
      $yedekTarihi = [datetime]::ParseExact($Matches[1], 'yyyyMMdd', $null)
      if ($yedekTarihi -lt $sinir) {
        Remove-Item -Recurse -Force $klasor.FullName
        Yaz "eski  $($klasor.Name) bilgisayardan silindi ($($Matches[1]))"
      }
    }
  }

  $toplam = @(Get-ChildItem -Path $Hedef -Directory -Filter 'orbit-yedek-*').Count
  Yaz "bitti indirilen=$indirilen github_silinen=$silinen hata=$hata bilgisayardaki_yedek=$toplam"
  Set-Content -Path (Join-Path $Hedef 'son-calisma.txt') -Value (Get-Date -Format o) -Encoding UTF8
  if ($hata -gt 0) { exit 1 }
}
catch {
  Yaz "HATA  $($_.Exception.Message)"
  exit 1
}
