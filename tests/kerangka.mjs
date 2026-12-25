// Pemeriksa tabrakan untuk bangunan yang berputar miring (denah alun-alun, ADR 0073): dua benda diukur di kerangka
// bangunan salah satunya, titik diukur di kerangka bangunan bendanya.
import { batas, kerangkaDi, luruskan, luruskanTitik } from "../components/stasiun/lantai.js";

const tembolok = new WeakMap();
const rumah = (o) => {
  if (!tembolok.has(o)) tembolok.set(o, { F: kerangkaDi(o.m[12], o.m[14]), kotak: new Map() });
  return tembolok.get(o);
};
const di = (o, F) => {
  const t = rumah(o), k = F ? `${F.x},${F.z}` : "";
  if (!t.kotak.has(k)) t.kotak.set(k, batas(luruskan(o, F)));
  return t.kotak.get(k);
};
export const pasangan = (a, b) => {
  const F = rumah(a).F ?? rumah(b).F;
  return [di(a, F), di(b, F)];
};
export const kotakSendiri = (o) => di(o, rumah(o).F);
export const titikDi = (o, p) => luruskanTitik(rumah(o).F, p);
