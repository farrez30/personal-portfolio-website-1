// Gerbang baseline di CI (ADR 0055, slice 6). Memuat tiap skenario di Chrome tanpa cache, dalam konteks
// baru, lalu mengukur hal yang tidak bergantung pada kecepatan mesin: byte, JS, jumlah permintaan, CLS,
// galat konsol, dan dunia 3D siap. Skor, LCP, dan TBT Lighthouse bergantung CPU runner bersama dan tidak
// digerbang di sini. Tanpa dependensi: Chrome dipanggil lewat DevTools Protocol dan WebSocket bawaan Node.
//
//   node scripts/gerbang/gerbang.mjs <asal> [--ulang 3] [--anggaran berkas.json]
// Chrome dari CHROME_PATH atau lokasi umum. Keluar 1 bila ada pelanggaran.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, appendFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cekAnggaran, periksa, tabel } from './gerbang-lib.mjs';

const arg = (/** @type {string} */ k, /** @type {string} */ d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const ASAL = process.argv[2]?.replace(/\/$/, '');
const ULANG = Number(arg('--ulang', '3'));
const ANGGARAN = arg('--anggaran', fileURLToPath(new URL('./anggaran.json', import.meta.url)));
if (!ASAL?.startsWith('http')) { console.error('pakai: gerbang.mjs <asal> [--ulang 3] [--anggaran berkas]'); process.exit(2); }
const skenario = cekAnggaran(JSON.parse(readFileSync(ANGGARAN, 'utf8')));

const CARI = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].filter(Boolean);
const chrome = CARI.find((p) => existsSync(/** @type {string} */ (p)));
if (!chrome) { console.error('Chrome tidak ditemukan; isi CHROME_PATH'); process.exit(2); }

const profil = mkdtempSync(join(tmpdir(), 'gerbang-'));
const proses = spawn(/** @type {string} */ (chrome), ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profil}`, '--no-sandbox', '--disable-gpu-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--no-first-run', '--mute-audio', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const ws = await new Promise((ok, gagal) => {
	let buf = '';
	const t = setTimeout(() => gagal(new Error('Chrome tidak membuka port DevTools')), 30000);
	proses.stderr.on('data', (d) => { buf += d; const m = buf.match(/ws:\/\/\S+/); if (m) { clearTimeout(t); ok(m[0]); } });
	proses.on('exit', (k) => gagal(new Error(`Chrome berhenti (${k})`)));
});

/** Klien CDP seperlunya. */
const sok = new WebSocket(ws);
await new Promise((ok, gagal) => { sok.onopen = ok; sok.onerror = () => gagal(new Error('WebSocket DevTools gagal')); });
let nomor = 0;
const tunggu = new Map();
/** @type {((e: any) => void)[]} */ const pendengar = [];
sok.onmessage = (m) => {
	const d = JSON.parse(String(m.data));
	if (d.id && tunggu.has(d.id)) { const { ok, gagal } = tunggu.get(d.id); tunggu.delete(d.id); d.error ? gagal(new Error(`${d.error.message}`)) : ok(d.result); }
	else pendengar.forEach((f) => f(d));
};
const kirim = (/** @type {string} */ method, /** @type {any} */ params = {}, /** @type {string | undefined} */ sessionId) => new Promise((ok, gagal) => {
	const id = ++nomor; tunggu.set(id, { ok, gagal });
	sok.send(JSON.stringify({ id, method, params, sessionId }));
});

const SKRIP_AWAL = (/** @type {string} */ mode) => `
	try { localStorage.setItem('mode', ${JSON.stringify(mode)}); } catch {}
	window.__cls = 0;
	new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });`;

/** Satu pemuatan dingin di konteks baru. @param {any} s */
async function ukur(s) {
	const { browserContextId } = /** @type {any} */ (await kirim('Target.createBrowserContext'));
	const { targetId } = /** @type {any} */ (await kirim('Target.createTarget', { url: 'about:blank', browserContextId }));
	const { sessionId } = /** @type {any} */ (await kirim('Target.attachToTarget', { targetId, flatten: true }));
	const c = (/** @type {string} */ m, /** @type {any} */ p) => kirim(m, p, sessionId);
	let byte = 0, js = 0, permintaan = 0, galat = 0, gagal = 0, status = 0;
	const jenis = new Map();
	const lihat = (/** @type {any} */ d) => {
		if (d.sessionId !== sessionId) return;
		const p = d.params;
		if (d.method === 'Network.requestWillBeSent') permintaan++;
		if (d.method === 'Network.responseReceived') {
			jenis.set(p.requestId, p.type);
			if (p.type === 'Document' && !status) status = p.response.status;
			if (p.response.status >= 400 && p.type !== 'Document') gagal++;
		}
		if (d.method === 'Network.loadingFinished') { byte += p.encodedDataLength; if (jenis.get(p.requestId) === 'Script') js += p.encodedDataLength; }
		if (d.method === 'Network.loadingFailed' && !p.canceled) gagal++;
		if (d.method === 'Runtime.exceptionThrown') galat++;
		if (d.method === 'Runtime.consoleAPICalled' && p.type === 'error') galat++;
	};
	pendengar.push(lihat);
	await c('Network.enable', {}); await c('Runtime.enable', {}); await c('Page.enable', {});
	await c('Network.setCacheDisabled', { cacheDisabled: true });
	await c('Emulation.setDeviceMetricsOverride', { width: 412, height: 823, deviceScaleFactor: 1.75, mobile: true });
	await c('Page.addScriptToEvaluateOnNewDocument', { source: SKRIP_AWAL(s.mode) });
	await c('Page.navigate', { url: ASAL + s.jalur });
	const mulai = Date.now();
	/** @param {string} ekspresi */
	const nilai = async (ekspresi) => /** @type {any} */ (await c('Runtime.evaluate', { expression: ekspresi, returnByValue: true })).result?.value;
	while (Date.now() - mulai < 30000 && (await nilai('document.readyState')) !== 'complete') await new Promise((r) => setTimeout(r, 200));
	let duniaSiap = !s.dunia;
	if (s.dunia) {
		while (Date.now() - mulai < 180000 && !(duniaSiap = await nilai('performance.getEntriesByName("stasiun:siap").length > 0'))) await new Promise((r) => setTimeout(r, 500));
	}
	await new Promise((r) => setTimeout(r, 2500));
	const cls = await nilai('window.__cls');
	pendengar.splice(pendengar.indexOf(lihat), 1);
	await kirim('Target.disposeBrowserContext', { browserContextId });
	return { status, totalKb: byte / 1024, jsKb: js / 1024, cls: typeof cls === 'number' ? cls : NaN, permintaan, galat, gagal, duniaSiap };
}

let gagalSemua = false;
const baris = [];
try {
	for (const s of skenario) {
		const hasil = [];
		for (let i = 0; i < ULANG; i++) {
			const u = await ukur(s);
			hasil.push(u);
			console.log(JSON.stringify({ skenario: s.nama, ke: i + 1, ...u, totalKb: Math.round(u.totalKb), jsKb: Math.round(u.jsKb), cls: +u.cls.toFixed(3) }));
		}
		const h = periksa(s, hasil);
		baris.push({ nama: s.nama, hasil: h, anggaran: s });
		if (!h.lolos) { gagalSemua = true; for (const p of h.pelanggaran) console.error('PELANGGARAN', p); }
	}
} finally {
	sok.close(); proses.kill(); await new Promise((r) => setTimeout(r, 500));
	try { rmSync(profil, { recursive: true, force: true }); } catch {}
}
const md = tabel(baris);
console.log('\n' + md);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, '### Gerbang baseline\n\n' + md);
process.exit(gagalSemua ? 1 : 0);
