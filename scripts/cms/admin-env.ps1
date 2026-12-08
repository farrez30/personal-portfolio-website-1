# Mengisi env proxy admin Sveltia (ADR 0051) di API portofolio, ayam-pod. Tidak ada nilai rahasia yang
# diketik, ditampilkan, atau lewat argumen:
#   - Secret klien Google: salin dari konsol Google (tombol salin), skrip membacanya dari clipboard,
#     mengecek bentuknya, lalu mengosongkan clipboard.
#   - Kunci privat GitHub App: berkas .pem yang diunduh dari halaman app, dibaca dari disk.
#   - Kunci sesi: dibuat acak di sini bila belum ada di server, tidak pernah ditampilkan.
# Semua dikirim lewat stdin SSH ke `pasang.sh env`, yang hanya mencetak nama dan panjangnya.
#
# Contoh (ID di bawah bukan rahasia):
#   salin Client secret dari Google, lalu
#   powershell -File scripts\cms\admin-env.ps1 -GoogleId 123-abc.apps.googleusercontent.com `
#     -AppId 1234567 -InstalasiId 87654321 -PemBerkas D:\Downloads\nama-app.private-key.pem `
#     -Email alamat-google-anda@gmail.com -AsalApi https://api.farrez.dev
# Tambah -Kering untuk melihat apa yang akan dikirim tanpa menyentuh server.
param(
  [Parameter(Mandatory = $true)][string]$GoogleId,
  [Parameter(Mandatory = $true)][string]$AppId,
  [Parameter(Mandatory = $true)][string]$InstalasiId,
  [Parameter(Mandatory = $true)][string]$PemBerkas,
  [Parameter(Mandatory = $true)][string]$Email,
  [Parameter(Mandatory = $true)][string]$AsalApi,
  [string]$AsalSitus = "https://farrez.dev",
  [string]$Server = "ayam-pod",
  [switch]$Kering
)
$ErrorActionPreference = "Stop"

if ($GoogleId -notmatch '^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$') { throw "GoogleId harus berbentuk <angka>-<huruf>.apps.googleusercontent.com" }
if ($AppId -notmatch '^[0-9]+$' -or $InstalasiId -notmatch '^[0-9]+$') { throw "AppId dan InstalasiId harus angka." }
if ($Email -notmatch '^[^@\s,]+@[^@\s,]+$') { throw "Email harus satu alamat." }
foreach ($a in @($AsalApi, $AsalSitus)) {
  if ($a -notmatch '^https://[a-z0-9.-]+$') { throw "Asal harus https://nama-host tanpa jalur dan tanpa garis miring akhir: $a" }
}

# Secret Google dari clipboard. Hanya bentuk dan panjang yang dicek; nilainya tidak dicetak.
$rahasia = (Get-Clipboard -Raw)
if ($null -eq $rahasia) { throw "Clipboard kosong. Salin Client secret dari konsol Google dulu." }
$rahasia = $rahasia.Trim()
if ($rahasia -notmatch '^GOCSPX-[A-Za-z0-9_-]{20,60}$') { throw "Isi clipboard bukan Client secret Google (harus berawalan GOCSPX-). Clipboard tidak diubah." }

# Kunci privat GitHub App: dikirim sebagai berkas 600 (ADMIN_GH_KUNCI_BERKAS), bukan satu baris di env. Satu baris
# dengan \n harfiah dirusak systemd EnvironmentFile (backslash dimakan) dan API crash-loop (terbukti 8 Des 2026).
if (-not (Test-Path -LiteralPath $PemBerkas)) { throw "Berkas kunci tidak ada: $PemBerkas" }
$pem = (Get-Content -LiteralPath $PemBerkas -Raw).Trim()
if ($pem -notmatch '^-----BEGIN (RSA )?PRIVATE KEY-----' -or $pem -notmatch '-----END (RSA )?PRIVATE KEY-----$') { throw "Berkas itu bukan kunci privat PEM." }

# Bukan "Ssh": PowerShell tidak membedakan huruf besar, jadi fungsi itu akan memanggil dirinya sendiri.
function Invoke-DiServer([string]$perintah) {
  & ssh -n -o BatchMode=yes -o ConnectTimeout=15 $Server $perintah
  if ($LASTEXITCODE -ne 0) { throw "ssh gagal: $perintah" }
}

# Kunci sesi dibuat sekali. Memutarnya hanya memaksa login ulang, tetapi tidak perlu tiap kali skrip jalan.
$punyaSesi = $false
if (-not $Kering) {
  $n = (& ssh -n -o BatchMode=yes -o ConnectTimeout=15 $Server "grep -c '^ADMIN_SESI_KUNCI=' ~/.config/portofolio-api/env || true")
  $punyaSesi = ("$n".Trim() -eq "1")
}

$baris = [ordered]@{
  ADMIN_EMAIL           = $Email.ToLower()
  ADMIN_GOOGLE_ID       = $GoogleId
  ADMIN_GOOGLE_RAHASIA  = $rahasia
  ADMIN_ASAL_API        = $AsalApi
  ADMIN_ASAL_SITUS      = $AsalSitus
  ADMIN_GH_APP_ID       = $AppId
  ADMIN_GH_INSTALASI_ID = $InstalasiId
  ADMIN_GH_KUNCI_BERKAS = '/home/ubuntu/.config/portofolio-api/gh-app.pem'
}
if (-not $punyaSesi) {
  $b = New-Object byte[] 32
  [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
  $baris["ADMIN_SESI_KUNCI"] = (($b | ForEach-Object { $_.ToString('x2') }) -join '')
}

if ($Kering) {
  Write-Host "Mode kering: tidak ada yang dikirim. Yang akan diisi di $Server :"
  foreach ($k in $baris.Keys) { Write-Host ("  {0} ({1} karakter)" -f $k, $baris[$k].Length) }
  return
}

# Berkas kunci lewat scp, bukan pipa PowerShell 5.1 (BOM dan CRLF ikut, dan satu salinan pernah terpotong).
# Sesudahnya CR dibuang, mode 600, dan openssl harus bisa membacanya sebelum env disentuh.
& scp -q -o BatchMode=yes $PemBerkas "${Server}:.config/portofolio-api/gh-app.pem"
if ($LASTEXITCODE -ne 0) { throw "scp kunci gagal" }
Invoke-DiServer "cd ~/.config/portofolio-api && sed -i 's/\r$//' gh-app.pem && chmod 600 gh-app.pem && openssl rsa -in gh-app.pem -check -noout && sed -i '/^ADMIN_GH_KUNCI=/d' env"

$isi = (($baris.GetEnumerator() | ForEach-Object { "$($_.Key)=$($_.Value)" }) -join "`n") + "`n"
# pasang.sh env membuang BOM dan CR dari pipa PowerShell 5.1 dan hanya mencetak nama dan panjang.
$isi | & ssh -o BatchMode=yes -o ConnectTimeout=15 $Server "~/portofolio-api/pasang.sh env"
if ($LASTEXITCODE -ne 0) { throw "Env gagal diisi di server." }
Set-Clipboard -Value $null
$isi = $null; $rahasia = $null; $pem = $null

Invoke-DiServer "systemctl --user restart portofolio-api.service; sleep 2; curl -fsS -m 3 http://127.0.0.1:8787/health; echo"
$kode = (& ssh -n -o BatchMode=yes -o ConnectTimeout=15 $Server "curl -s -o /dev/null -w '%{http_code}' -m 3 http://127.0.0.1:8787/auth")
if ("$kode".Trim() -ne "302") { throw "GET /auth menjawab $kode, seharusnya 302 ke Google. Cek: ssh $Server 'journalctl --user -u portofolio-api -n 20 --no-pager'" }
Write-Host "Proxy admin hidup: /auth mengalihkan ke Google (302). Clipboard sudah dikosongkan."
