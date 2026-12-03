// Mode tampilan situs (ModeProvider.jsx di situs lama): "imersif" (dunia 3D) atau "ringan". null sampai
// terpasang di peramban, jadi server dan render pertama selalu HTML biasa. Aturan pilihan awal memakai
// fungsi yang sama dengan situs lama (components/mode/pilihMode.js): pilihan pengunjung menang, tanpa
// pilihan perangkat lemah, hemat data, atau gerak dikurangi mendapat Ringan.
import { pilihModeAwal } from '../../../components/mode/pilihMode.js';

/** @typedef {'imersif' | 'ringan'} Mode */

const status = $state(/** @type {{ mode: Mode | null }} */ ({ mode: null }));

/** @returns {Mode | null} */
export const modeKini = () => status.mode;

/** @param {Mode} m */
export function setMode(m) {
	try {
		localStorage.setItem('mode', m);
	} catch {}
	status.mode = m;
	document.documentElement.dataset.mode = m;
}

// Dipanggil sekali dari layout sesudah terpasang. WebGL2 baru diperiksa di sini; skrip pra-gambar
// menganggapnya ada supaya gambar pertama tidak tertahan.
export function pasangMode() {
	/** @type {string | null} */
	let simpanan = null;
	try {
		simpanan = localStorage.getItem('mode');
	} catch {}
	const m = /** @type {Mode} */ (pilihModeAwal(simpanan, lingkungan()));
	status.mode = m;
	document.documentElement.dataset.mode = m;
}

function lingkungan() {
	const nav = /** @type {any} */ (navigator);
	let webgl2 = false;
	try {
		webgl2 = !!document.createElement('canvas').getContext('webgl2');
	} catch {}
	return {
		kurangiGerak: matchMedia('(prefers-reduced-motion: reduce)').matches,
		hematData: !!nav.connection?.saveData,
		memori: nav.deviceMemory ?? null,
		inti: nav.hardwareConcurrency ?? null,
		webgl2
	};
}

// Skrip pemblokir sebelum gambar pertama (TiraiDunia.jsx): data-mode dari aturan yang sama, dan
// data-gerak bila gerak tidak dikurangi, supaya beranda langsung memakai susunannya dan hero langsung
// setinggi versi bergerak (gerbang.css). Tanpa JS tidak ada atribut, jadi susunan Ringan yang tampil.
export const SKRIP_PRA_GAMBAR = `<script>(function(){try{var s=null;try{s=localStorage.getItem("mode")}catch(e){}var n=navigator;var env={kurangiGerak:matchMedia("(prefers-reduced-motion: reduce)").matches,hematData:!!(n.connection&&n.connection.saveData),memori:n.deviceMemory==null?null:n.deviceMemory,inti:n.hardwareConcurrency==null?null:n.hardwareConcurrency,webgl2:true};var m=(${pilihModeAwal.toString()})(s,env);document.documentElement.setAttribute("data-mode",m);if(!env.kurangiGerak)document.documentElement.setAttribute("data-gerak","1")}catch(e){}})();</${'script'}>`;
