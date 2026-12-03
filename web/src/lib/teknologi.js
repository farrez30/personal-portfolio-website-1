// Dibuat oleh web/scripts/ikon.mjs dari react-icons; jangan disunting tangan.
// Sumber: components/arsitektur/teknologi.js.
import * as IKON from './ikon.js';

/** @type {Record<string, {nama: {id: string, en: string}, ikon: {viewBox: string, jalur: string[]}}>} */
export const TEKNOLOGI = {
	"nextjs": { nama: {"id":"Next.js","en":"Next.js"}, ikon: IKON.SiNextdotjs },
	"react": { nama: {"id":"React","en":"React"}, ikon: IKON.SiReact },
	"typescript": { nama: {"id":"TypeScript","en":"TypeScript"}, ikon: IKON.SiTypescript },
	"postgresql": { nama: {"id":"PostgreSQL","en":"PostgreSQL"}, ikon: IKON.SiPostgresql },
	"prisma": { nama: {"id":"Prisma","en":"Prisma"}, ikon: IKON.SiPrisma },
	"drizzle": { nama: {"id":"Drizzle ORM","en":"Drizzle ORM"}, ikon: IKON.PiDatabaseBold },
	"playwright": { nama: {"id":"Playwright","en":"Playwright"}, ikon: IKON.SiPlaywright },
	"astro": { nama: {"id":"Astro","en":"Astro"}, ikon: IKON.SiAstro },
	"jetpackcompose": { nama: {"id":"Jetpack Compose","en":"Jetpack Compose"}, ikon: IKON.SiJetpackcompose },
	"sqlserver": { nama: {"id":"SQL Server","en":"SQL Server"}, ikon: IKON.SiMicrosoftsqlserver },
	"express": { nama: {"id":"Express","en":"Express"}, ikon: IKON.SiExpress },
	"bun": { nama: {"id":"Bun","en":"Bun"}, ikon: IKON.SiBun },
	"docker": { nama: {"id":"Docker","en":"Docker"}, ikon: IKON.SiDocker },
	"github": { nama: {"id":"GitHub","en":"GitHub"}, ikon: IKON.SiGithub },
	"githubactions": { nama: {"id":"GitHub Actions","en":"GitHub Actions"}, ikon: IKON.SiGithubactions },
	"vercel": { nama: {"id":"Vercel","en":"Vercel"}, ikon: IKON.SiVercel },
	"cloudflare": { nama: {"id":"Cloudflare Workers","en":"Cloudflare Workers"}, ikon: IKON.SiCloudflare },
	"kotlin": { nama: {"id":"Kotlin","en":"Kotlin"}, ikon: IKON.SiKotlin },
	"android": { nama: {"id":"Android","en":"Android"}, ikon: IKON.SiAndroid },
	"whatsapp": { nama: {"id":"WhatsApp","en":"WhatsApp"}, ikon: IKON.SiWhatsapp },
	"meta": { nama: {"id":"Iklan Meta","en":"Meta ads"}, ikon: IKON.SiMeta },
	"pwa": { nama: {"id":"PWA","en":"PWA"}, ikon: IKON.SiPwa },
	"excel": { nama: {"id":"Berkas Excel","en":"Excel file"}, ikon: IKON.SiMicrosoftexcel },
	"html": { nama: {"id":"HTML statis","en":"Static HTML"}, ikon: IKON.SiHtml5 },
	"python": { nama: {"id":"Python","en":"Python"}, ikon: IKON.SiPython },
	"svelte": { nama: {"id":"Svelte","en":"Svelte"}, ikon: IKON.SiSvelte },
	"vite": { nama: {"id":"Vite","en":"Vite"}, ikon: IKON.SiVite },
	"go": { nama: {"id":"Go","en":"Go"}, ikon: IKON.SiGo },
	"redis": { nama: {"id":"Redis","en":"Redis"}, ikon: IKON.SiRedis },
	"k6": { nama: {"id":"k6 (uji beban)","en":"k6 (load test)"}, ikon: IKON.SiK6 },
	"peramban": { nama: {"id":"Peramban","en":"Browser"}, ikon: IKON.PiBrowserBold },
	"hp": { nama: {"id":"HP","en":"Phone"}, ikon: IKON.PiDeviceMobileBold },
	"penyimpananHp": { nama: {"id":"Penyimpanan di HP","en":"On-device storage"}, ikon: IKON.PiHardDrivesBold },
	"foto": { nama: {"id":"Penyimpanan foto","en":"Photo storage"}, ikon: IKON.PiImageBold },
	"email": { nama: {"id":"Email","en":"Email"}, ikon: IKON.PiEnvelopeSimpleBold },
	"push": { nama: {"id":"Notifikasi push","en":"Push notifications"}, ikon: IKON.PiBellRingingBold },
	"pdf": { nama: {"id":"PDF","en":"PDF"}, ikon: IKON.PiFilePdfBold },
	"tautan": { nama: {"id":"Tautan berbagi","en":"Share link"}, ikon: IKON.PiLinkSimpleBold },
	"jadwal": { nama: {"id":"Tugas terjadwal","en":"Scheduled job"}, ikon: IKON.PiClockClockwiseBold },
	"mcp": { nama: {"id":"Server MCP","en":"MCP server"}, ikon: IKON.PiPlugsConnectedBold },
	"bursa": { nama: {"id":"Bursa (testnet)","en":"Exchange (testnet)"}, ikon: IKON.PiChartLineUpBold },
	"kamera": { nama: {"id":"Kamera aksi","en":"Action camera"}, ikon: IKON.PiCameraBold },
	"wifi": { nama: {"id":"WiFi kamera","en":"Camera WiFi"}, ikon: IKON.PiWifiHighBold },
	"cekAturan": { nama: {"id":"Cek aturan iklan","en":"Ad policy check"}, ikon: IKON.PiShieldCheckBold },
	"mesin": { nama: {"id":"Mesin","en":"Engine"}, ikon: IKON.PiGearSixBold },
	"izin": { nama: {"id":"Cek hak akses","en":"Access check"}, ikon: IKON.PiLockKeyBold },
	"basisPengetahuan": { nama: {"id":"Basis pengetahuan","en":"Knowledge base"}, ikon: IKON.PiFilesBold },
	"audit": { nama: {"id":"Log audit","en":"Audit log"}, ikon: IKON.PiListChecksBold },
	"antrean": { nama: {"id":"Ruang tunggu","en":"Waiting room"}, ikon: IKON.PiQueueBold },
	"karcis": { nama: {"id":"Karcis bertanda tangan","en":"Signed ticket"}, ikon: IKON.PiTicketBold },
};

export const KELOMPOK = ["fitur","stack","infrastruktur"];

/** Teknologi dalam satu langkah alur, urut sesuai data; kunci tak dikenal dilewati. @param {string[]} [kunci] */
export const teknologiDari = (kunci = []) =>
	kunci.filter((k) => TEKNOLOGI[k]).map((k) => ({ kunci: k, ...TEKNOLOGI[k] }));
