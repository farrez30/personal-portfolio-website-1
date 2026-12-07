import { describe, expect, it } from 'vitest';
import { kunciTurnstile } from './turnstile.js';

describe('kunciTurnstile', () => {
	it('memakai TURNSTILE_SITE_KEY, lalu nama lama, dengan spasi dipangkas', () => {
		expect(kunciTurnstile({ TURNSTILE_SITE_KEY: ' 0x4AAAAAAAabcdef ' }, false)).toBe('0x4AAAAAAAabcdef');
		expect(kunciTurnstile({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: '0x4AAAAAAAabcdef' }, false)).toBe('0x4AAAAAAAabcdef');
		expect(kunciTurnstile({ TURNSTILE_SITE_KEY: '0x4AAAAAAAnew1234', NEXT_PUBLIC_TURNSTILE_SITE_KEY: '0x4AAAAAAAold1234' }, false)).toBe('0x4AAAAAAAnew1234');
	});
	it('kosong: produksi tetap kosong, pengembangan memakai kunci uji', () => {
		expect(kunciTurnstile({}, false)).toBe('');
		expect(kunciTurnstile({}, true)).toBe('1x00000000000000000000AA');
	});
	it.each([['pendek'], ['ada spasi di tengah kunci'], ['<script>alert(1)</script>'], ['x'.repeat(100)], ['"; evil']])('nilai tak sah %j dibuang, bukan dikirim ke halaman', (v) => {
		expect(kunciTurnstile({ TURNSTILE_SITE_KEY: v }, false)).toBe('');
		expect(kunciTurnstile({ TURNSTILE_SITE_KEY: v }, true)).toBe('1x00000000000000000000AA');
	});
});
