<script>
	// Alamat email yang disalin sekali klik (SalinEmail.jsx): kabarnya muncul di tempat, bukan
	// toast. Tanpa izin clipboard (http, browser lama) jatuh ke mailto biasa.
	/** @type {{ email: string, label: string, tersalin: string }} */
	let { email, label, tersalin } = $props();
	let baru = $state(false);
	/** @type {ReturnType<typeof setTimeout> | undefined} */
	let jam;
	$effect(() => () => clearTimeout(jam));

	/** @param {MouseEvent} e */
	async function salin(e) {
		if (!navigator.clipboard) return;
		e.preventDefault();
		try {
			await navigator.clipboard.writeText(email);
			baru = true;
			clearTimeout(jam);
			jam = setTimeout(() => (baru = false), 1800);
		} catch {
			location.href = `mailto:${email}`;
		}
	}
</script>

<a
	href="mailto:{email}"
	class="mono ringan-surel"
	onclick={salin}
	aria-label="{label}: {email}"
	data-tersalin={baru || undefined}
>
	<span class="ringan-surel__alamat">{email}</span>
	<span class="ringan-surel__kabar" role="status">{baru ? tersalin : ''}</span>
</a>
