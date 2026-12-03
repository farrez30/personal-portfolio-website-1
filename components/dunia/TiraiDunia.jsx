import { routing } from "@/i18n/routing";
import { pilihModeAwal } from "@/components/mode/pilihMode";

// Skrip pemblokir sebelum gambar pertama: di beranda, pengunjung yang akan mendapat mode
// Imersif langsung melihat layar loader, bukan hero yang sekejap kemudian tertutup ular.
// Aturan mode memakai fungsi yang sama dengan ModeProvider (pilihModeAwal), disalin apa adanya
// ke skrip. WebGL2 tidak diperiksa di sini supaya gambar pertama tidak tertahan; bila ternyata
// tidak ada, ModeProvider memilih Ringan dan tirai langsung dilepas.
const beranda = `^/(${routing.locales.join("|")})/?$`;
// Skrip yang sama juga mengisi data-mode di semua halaman, supaya beranda langsung memakai
// susunan Ringan atau Imersif (tanpa atribut, misalnya tanpa JS, yang tampil susunan Ringan), dan
// data-gerak bila gerak tidak dikurangi, supaya hero langsung setinggi versi bergerak (gerbang.css).
const skrip = `(function(){try{var s=null;try{s=localStorage.getItem("mode")}catch(e){}var n=navigator;var env={kurangiGerak:matchMedia("(prefers-reduced-motion: reduce)").matches,hematData:!!(n.connection&&n.connection.saveData),memori:n.deviceMemory==null?null:n.deviceMemory,inti:n.hardwareConcurrency==null?null:n.hardwareConcurrency,webgl2:true};var m=(${pilihModeAwal.toString()})(s,env);document.documentElement.setAttribute("data-mode",m);if(!env.kurangiGerak)document.documentElement.setAttribute("data-gerak","1");if(m==="imersif"&&new RegExp(${JSON.stringify(beranda)}).test(location.pathname))document.documentElement.setAttribute("data-dunia","muat")}catch(e){}})();`;

export default function TiraiDunia() {
  return <script dangerouslySetInnerHTML={{ __html: skrip }} />;
}
