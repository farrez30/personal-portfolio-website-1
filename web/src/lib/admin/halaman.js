// Halaman /admin: memuat Sveltia CMS dari unpkg, versi dan hash dikunci (SRI). 5.3.0 adalah versi
// yang lolos spike ADR 0051 (api_root, sign-in lewat proxy, simpan lewat GraphQL). Ganti versi
// hanya setelah mengulang spike dan memperbarui hash: curl -sL <url> | openssl dgst -sha384 -binary | openssl base64 -A
export const SVELTIA = {
	versi: '5.3.0',
	url: 'https://unpkg.com/@sveltia/cms@5.3.0/dist/sveltia-cms.js',
	integritas: 'sha384-h3FD/VVpq17MkEubLTKl4F5tmkVYMS1m2tkB0g43Xmw6V88KE8l9dV6G765Ik8QW'
};

export const halamanAdmin = () => `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Admin</title>
<link href="/admin/config.yml" type="application/yaml" rel="cms-config-url">
</head>
<body>
<script src="${SVELTIA.url}" integrity="${SVELTIA.integritas}" crossorigin="anonymous"></script>
</body>
</html>
`;
