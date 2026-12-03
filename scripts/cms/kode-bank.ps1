# Kode tamu bank gerak (farrez.vercel.app/bank, ADR 0028). Kode dibuat dan disimpan Bitwarden.
# Yang diketik hanya kata sandi utama Bitwarden.
#
# Buka vault sekali per terminal:   $env:BW_SESSION = bw unlock --raw
#
# Produksi (bawaan):                npm run bank:kode -- -Nama Zidni
#   Sejak slice 2 tulis ulang (ADR 0060) kode tamu tinggal di API Rust di ayam-pod. Kode dikirim
#   dari Bitwarden lewat stdin SSH ke `pasang.sh kode-bank buat`, tidak lewat argumen atau layar.
# Lokal (DB uji Payload di .env.local): npm run bank:kode -- -Nama Zidni -Lokal
#
# Daftar:  ssh ayam-pod '~/portofolio-api/pasang.sh kode-bank daftar'
# Cabut:   ssh ayam-pod '~/portofolio-api/pasang.sh kode-bank cabut --id <id>'
# Kodenya dibagikan dari item Bitwarden "Bank gerak: <nama> (produksi)".
param(
  [Parameter(Mandatory = $true)][string]$Nama,
  [switch]$Lokal
)
$ErrorActionPreference = "Stop"
$kit = "D:\projects\ayam\ai-farrez\kit\akun-bitwarden.ps1"
$label = if ($Lokal) { "lokal" } else { "produksi" }
$asal = if ($Lokal) { "http://localhost:3000" } else { "https://farrez.vercel.app" }

$item = & $kit -Nama "Bank gerak: $Nama ($label)" -Username $Nama -Url "$asal/bank/masuk" `
  -Folder "Pribadi/Portofolio/Bank gerak" -Panjang 16 -TanpaSimbol `
  -Catatan "Kode tamu katalog bank gerak di farrez.vercel.app/bank (ADR 0028 dan 0060 portofolio). Kode ini dibagikan ke $Nama. Disimpan di API portofolio di ayam-pod. Mencabut: ssh ayam-pod '~/portofolio-api/pasang.sh kode-bank cabut --id <id>' (id dari kode-bank daftar)."

if ($Lokal) {
  $env:NODE_OPTIONS = ""
  & bw get password $item.Id | node "--env-file=.env.local" scripts/cms/kode-bank.mjs --nama $Nama
  if ($LASTEXITCODE -ne 0) { throw "Kode bank gagal disimpan." }
  return
}

if ($Nama -notmatch '^[\p{L}\p{N} ._-]{1,60}$') { throw "Nama hanya huruf, angka, spasi, titik, garis bawah, tanda hubung." }
# Kode lewat stdin SSH; pasang.sh membuang BOM dan CR dari pipa PowerShell 5.1.
& bw get password $item.Id | ssh -o BatchMode=yes -o ConnectTimeout=15 ayam-pod "~/portofolio-api/pasang.sh kode-bank buat --nama '$Nama'"
if ($LASTEXITCODE -ne 0) { throw "Kode bank gagal disimpan di API." }
Write-Host "Kode untuk $Nama tersimpan di API (dan di Bitwarden). Bagikan dari item Bitwarden-nya."
