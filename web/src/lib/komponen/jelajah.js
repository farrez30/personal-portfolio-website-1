// Garis antarsimpul diagram arsitektur: kurva S dari tepi kanan simpul ke tepi kiri simpul
// berikutnya, 4 px di luar lingkarnya. Simpul yang belum terukur menghasilkan null.

/** @param {({ x: number, y: number, r: number } | null)[]} titik */
export const ruas = (titik) =>
	titik.slice(1).map((b, i) => {
		const a = titik[i];
		if (!a || !b) return null;
		const x1 = a.x + a.r + 4;
		const x2 = b.x - b.r - 4;
		const tengah = (x1 + x2) / 2;
		return `M ${x1} ${a.y} C ${tengah} ${a.y}, ${tengah} ${b.y}, ${x2} ${b.y}`;
	});
