# 0041. Hand-painted texture atlas on toon surfaces

- Date: 2026-12-03
- Status: Accepted. Supersedes option 6 of ADR 0034 ("AI textures deferred") and the "no albedo texture" line of the look-dev sheet `docs/look-dev/cerita-v5.md`. The toon ramp, ink line and atmosphere layers of ADR 0034 stay.

## Context

Farrez: textures and "skin" are "masih terlalu basic dan polos" (trees, buildings, people, laptops, portfolio images). ADR 0034 deferred AI textures because the world is merged per material with vertex colour and no uniform UV density.

## Options considered

1. **K1 only.** Richer primitives (hair, two-colour clothes, poses), one palette atlas, decals. No new assets; surfaces stay flat.
2. **K1 + K3 (chosen).** K1 plus a small hand-painted texture atlas (wood, brick, tiles, fabric, later screens and posters) made in Google Flow from the look-dev style block.
3. **K1 + K2 (+ K3).** CC0 rigged characters (Quaternius, KayKit, Kenney). Needs GLTFLoader and asset tooling (a new dependency), and skinning cost on phones was not measured. Not chosen now.

Evidence: in the previs cafe (`_referensi/portofolio-arah/studio-divisi/previs/kafe.html`) K1 and K1 + K3 both draw 71 calls; the four 512 px textures weigh 187 KB. Research: Messenger by Abeto ships a toon world on old phones with one 16 x 16 colour atlas and a custom line system; small details (faces, cup patterns) are cheaper painted into textures than drawn by a shader.

## Decision

K1 + K3, decided by Farrez on 3 Dec 2026 after the side-by-side cafe render.

## Reasoning

In Farrez's words: textures and skin are "masih terlalu basic dan polos", and he chose K1 + K3 after seeing both in three.js.

## Consequences

- Surfaces that take a texture get box-projected UVs per metre (as the v4 props in the cassette-shop sheet), so tiles do not stretch; merged meshes keep one material per texture.
- Textures: one atlas per material family, 512 px on phones and 1024 px on desktop at most, sRGB, WebP; every image listed in `PROVENANCE.md` with prompt and Flow credits (Nano Banana was 0 credits on 3 Dec 2026).
- Fabric is painted in light grey and tinted by the person's vertex colour, so one texture serves every outfit.
- The look-dev sheet gets a texture section; the `hemat` quality level may drop textures.
- Revisit if textures fight the ink line (noise reads as dirt at phone size), or if total texture weight passes 1 MB.
