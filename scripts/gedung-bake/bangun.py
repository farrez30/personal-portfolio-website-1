# Gedung kampus dimodel ulang di Blender (bpy) dan cahayanya di-bake (ADR 0070).
#   python -I scripts/gedung-bake/bangun.py <folder dari ambil.mjs> public/assets/dunia/gedung [sampel] [ukuran] [id ...]
# Masukan: <id>.json (koordinat setempat gedung, three.js y ke atas). Keluaran: <id>.bin (format GDG1, gedungBake.js).
# Semua dikerjakan di kerangka setempat: pusat lantai di nol, dinding belakang di -z, sisi terbuka di +z.
import base64, gzip, json, math, os, random, struct, sys, tempfile, time
import numpy as np
import bpy, bmesh
from mathutils import Vector, Matrix

masuk, keluar = sys.argv[1], sys.argv[2]
SAMPEL = int(sys.argv[3]) if len(sys.argv) > 3 else 160
UKURAN = int(sys.argv[4]) if len(sys.argv) > 4 else 1536
PILIH = sys.argv[5:] or ["dorongan", "harga-diam", "tarikan", "biaya", "kelangsungan", "data", "kebiasaan"]
TINGGI = 3.3
MATAHARI = (-0.7, 0.55, 0.3)  # arah matahari di dunia (senja.js SORE.arah)

# Tiap gedung punya atap dan warna kain sendiri, supaya ketujuhnya tidak terbaca sebagai satu ruangan yang diulang.
GAYA = {
    "dorongan": ("genteng", [0xc9603f, 0xbf5638, 0xd56f4a, 0xb44f35], 0xd9594c, True),
    "harga-diam": ("genteng", [0x4f6f9e, 0x47648f, 0x5a7cab, 0x3f5b85], 0x3f6fae, False),
    "tarikan": ("genteng", [0x5f8f6a, 0x548160, 0x6a9c74, 0x4b7456], 0x3f8f6b, True),
    "biaya": ("genteng", [0x7d5a8c, 0x70507e, 0x8a669a, 0x64476f], 0x8a5fa8, False),
    "kelangsungan": ("surya", [0x2f4d7a], 0x4c8a5a, False),
    "data": ("seng", [0x6f7c8a, 0x7f8c9a], 0x5d6b80, False),
    "kebiasaan": ("genteng", [0xc98a2f, 0xbb7d28, 0xd69a3e, 0xaa7022], 0xd08a2e, True),
}


# Gaya maket (pilihan Farrez 30 Des 2026, docs/look-dev/maket-hidup.md): bahan bertekstur dari noise posisi,
# tepi dibevel, cahaya senja dari render pembanding. Semua gedung sejak disetujui Farrez 30 Des 2026.
MAKET = {"dorongan", "harga-diam", "tarikan", "biaya", "kelangsungan", "data", "kebiasaan"}


def bertekstur(m, jenis):
    """Serat, plester, atau anyaman di atas warna dasar; ikut terpanggang ke atlas."""
    nt = m.node_tree
    b = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if not b or not b.inputs["Base Color"].links:
        return
    warna = b.inputs["Base Color"].links[0].from_socket
    posisi = nt.nodes.new("ShaderNodeNewGeometry").outputs["Position"]

    def noise(skala, detail, regang=None):
        sumber = posisi
        if regang:
            mp = nt.nodes.new("ShaderNodeMapping")
            mp.inputs["Scale"].default_value = regang
            nt.links.new(posisi, mp.inputs["Vector"])
            sumber = mp.outputs["Vector"]
        n = nt.nodes.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = skala
        n.inputs["Detail"].default_value = detail
        nt.links.new(sumber, n.inputs["Vector"])
        return n.outputs["Fac"]

    def rentang(sumber, a, b_):
        r = nt.nodes.new("ShaderNodeMapRange")
        r.inputs["From Min"].default_value, r.inputs["From Max"].default_value = 0.3, 0.7
        r.inputs["To Min"].default_value, r.inputs["To Max"].default_value = a, b_
        nt.links.new(sumber, r.inputs["Value"])
        return r.outputs["Result"]

    def kali(faktor):
        s = nt.nodes.new("ShaderNodeVectorMath")
        s.operation = "SCALE"
        nt.links.new(warna, s.inputs[0])
        nt.links.new(faktor, s.inputs["Scale"])
        nt.links.new(s.outputs[0], b.inputs["Base Color"])

    def timbul(tinggi, kuat, jarak):
        bp = nt.nodes.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value, bp.inputs["Distance"].default_value = kuat, jarak
        nt.links.new(tinggi, bp.inputs["Height"])
        nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])

    # skala serat sengaja kasar: atlas 1536 px menelan detail di bawah sekitar 2 cm
    if jenis == "papan":
        serat = noise(5, 6, (0.5, 7, 7))
        kali(rentang(serat, 0.62, 1.24))
        timbul(serat, 0.3, 0.012)
    elif jenis == "kain":
        serat = noise(22, 2)
        kali(rentang(serat, 0.78, 1.18))
        timbul(serat, 0.6, 0.02)
    else:
        kali(rentang(noise(1.6, 5), 0.8, 1.12))
        timbul(noise(11, 3), 0.3 if jenis == "dinding" else 0.15, 0.02)


def jenis_bahan(nama):
    if nama.startswith("papan"):
        return "papan"
    if nama.startswith(("karpet", "rumbai", "kanopi")):
        return "kain"
    if ":lukis" in nama or nama.startswith("kulit"):
        return "dinding"
    return "umum"


def lin(h):
    f = lambda v: v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return tuple(f(((h >> s) & 255) / 255) for s in (16, 8, 0)) + (1.0,)


def ke_b(x, y, z):  # three (y atas) ke Blender (z atas)
    return Vector((x, -z, y))


def arr(s):
    return np.frombuffer(base64.b64decode(s), dtype=np.float32) if s else None


def bangun(gid, sementara):
    t0 = time.time()
    data = json.load(open(os.path.join(masuk, gid + ".json")))
    G = data["gedung"]
    W, D, dekat = G["w"], G["d"], G["dekat"]
    atap, warna_atap, kain, cerobong = GAYA[gid]
    maket = gid in MAKET
    random.seed(sum(map(ord, gid)))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    # ---- bahan: warna vertex x tekstur -------------------------------------------------------
    peta = {}
    for uid, url in data["tekstur"].items():
        p = os.path.join(sementara, f"{gid}-{uid[:8]}.png")
        open(p, "wb").write(base64.b64decode(url.split(",", 1)[1]))
        peta[uid] = bpy.data.images.load(p)
    cache = {}

    def bahan(tex=None, pancar=False, kasar=0.85):
        kunci = (tex, pancar, kasar)
        if kunci in cache:
            return cache[kunci]
        m = bpy.data.materials.new(f"m{len(cache)}")
        m.use_nodes = True
        n, l = m.node_tree.nodes, m.node_tree.links
        n.clear()
        out = n.new("ShaderNodeOutputMaterial")
        at = n.new("ShaderNodeAttribute")
        at.attribute_name = "col"
        sumber = at.outputs["Color"]
        if tex:
            t = n.new("ShaderNodeTexImage")
            t.image = peta[tex]
            kali = n.new("ShaderNodeMix")
            kali.data_type, kali.blend_type = "RGBA", "MULTIPLY"
            kali.inputs[0].default_value = 1.0
            l.new(sumber, kali.inputs[6])
            l.new(t.outputs["Color"], kali.inputs[7])
            sumber = kali.outputs[2]
        if pancar:
            e = n.new("ShaderNodeEmission")
            e.inputs["Strength"].default_value = 1.4
            l.new(sumber, e.inputs["Color"])
            l.new(e.outputs[0], out.inputs["Surface"])
        else:
            b = n.new("ShaderNodeBsdfPrincipled")
            b.inputs["Roughness"].default_value = kasar
            b.inputs["Specular IOR Level"].default_value = 0.25
            l.new(sumber, b.inputs["Base Color"])
            l.new(b.outputs[0], out.inputs["Surface"])
        cache[kunci] = m
        return m

    ikut, penghalang = [], []

    def buat(nama, verts, faces, warna_sudut, mat, uv=None, ke=ikut):
        me = bpy.data.meshes.new(nama)
        me.from_pydata(verts, [], faces)
        me.update()
        ca = me.color_attributes.new("col", "FLOAT_COLOR", "CORNER")
        ca.data.foreach_set("color", np.asarray(warna_sudut, dtype=np.float32).reshape(-1))
        lapis = me.uv_layers.new(name="UVMap")
        if uv is not None:
            lapis.data.foreach_set("uv", np.asarray(uv, dtype=np.float32).reshape(-1))
        me.materials.append(mat)
        o = bpy.data.objects.new(nama, me)
        scene.collection.objects.link(o)
        ke.append(o)
        return o

    def bevel(o, lebar):
        md = o.modifiers.new("bevel", "BEVEL")
        md.width, md.segments, md.limit_method, md.use_clamp_overlap = lebar, 1, "WEIGHT", True

    def bobot(me):  # hanya rusuk tajam yang cukup panjang untuk terlihat
        bm = bmesh.new()
        bm.from_mesh(me)
        lapis = bm.edges.layers.float.get("bevel_weight_edge") or bm.edges.layers.float.new("bevel_weight_edge")
        for e in bm.edges:
            tajam = len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(50)
            e[lapis] = 1.0 if tajam and e.calc_length() > 0.25 else 0.0
        bm.to_mesh(me)
        bm.free()

    def kotak(nama, x, y, z, ux, uy, uz, hex_, putar=None, lebar=0.012, kasar=0.85, ke=ikut):
        # ukuran dan posisi dalam sumbu three.js setempat
        a, b, c = ux / 2, uz / 2, uy / 2
        v = [Vector((sx * a, sy * b, sz * c)) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
        M = Matrix.Translation(ke_b(x, y, z)) @ (putar or Matrix())
        f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        o = buat(nama, [M @ p for p in v], f, [lin(hex_)] * 24, bahan(kasar=kasar), ke=ke)
        if lebar and min(ux, uy, uz) > 0.03:
            bobot(o.data)
            bevel(o, min(lebar, min(ux, uy, uz) * 0.3))
        return o

    # ---- geometri dari situs ---------------------------------------------------------------
    ada_papan = any(m["nama"].endswith(":papan") for m in data["mesh"])
    for i, m in enumerate(data["mesh"]):
        pos, col, uv = arr(m["pos"]).reshape(-1, 3), arr(m["col"]), arr(m["uv"])
        col = col.reshape(-1, 3) if col is not None else np.ones((len(pos), 3), np.float32)
        jenis = m["nama"].split(":")[1]
        if jenis == "papan":  # diganti papan satu per satu
            continue
        if jenis == "karpet":  # lantai karpet (cangkang) jadi lempeng, permadani (isi) berumbai
            for q in range(0, len(pos), 6):
                s = pos[q:q + 6]
                a, b = s.min(0), s.max(0)
                h = col[q]
                px, pz, ux, uz = (a[0] + b[0]) / 2, (a[2] + b[2]) / 2, b[0] - a[0], b[2] - a[2]
                tebal = 0.02 if m["kulit"] else 0.024
                o = kotak("karpet", px, b[1] + (0 if m["kulit"] else 0.012), pz, ux, tebal, uz, 0xffffff, lebar=0, kasar=1.0)
                o.data.color_attributes["col"].data.foreach_set("color", np.tile(np.append(h, 1.0), len(o.data.loops)).astype(np.float32))
                if not m["kulit"]:
                    for sisi in (-1, 1):
                        for k in range(int(uz / 0.09)):
                            kotak("rumbai", px + sisi * (ux / 2 + 0.05), b[1] + 0.008, pz - uz / 2 + 0.045 + k * 0.09, 0.1, 0.006, 0.026, 0xf1e3c8, lebar=0)
            continue
        verts = [ke_b(*p) for p in pos]
        faces = [(k, k + 1, k + 2) for k in range(0, len(pos), 3)]
        wc = np.concatenate([col, np.ones((len(col), 1), np.float32)], 1)
        o = buat(f"{m['nama']}-{i}", verts, faces, wc, bahan(m["peta"], pancar=jenis in ("lampu", "layar")),
                 uv.reshape(-1, 2) if uv is not None else None, ke=ikut if m["ikut"] else penghalang)
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bm.to_mesh(o.data)
        bm.free()
        if m["ikut"] and jenis in ("toon", "lukis"):
            bobot(o.data)
            bevel(o, 0.014)

    # komponen berwarna tertentu (tanaman hijau, kaca jendela) dicari dari warna vertex
    def komponen(hex_):
        target = np.array(lin(hex_)[:3])
        hasil = []
        for m in data["mesh"]:
            if not m["col"] or not m["nama"].endswith(":toon"):
                continue
            pos, col = arr(m["pos"]).reshape(-1, 3), arr(m["col"]).reshape(-1, 3)
            induk = {}

            def akar(a):
                while induk.setdefault(a, a) != a:
                    induk[a] = induk[induk[a]]
                    a = induk[a]
                return a

            kunci = {}
            for t in np.where(np.abs(col[::3] - target).max(1) < 0.01)[0]:
                ks = [tuple(np.round(pos[t * 3 + j], 3)) for j in range(3)]
                for k in ks:
                    induk[akar(k)] = akar(ks[0])
                kunci[t] = ks[0]
            grup = {}
            for t, k in kunci.items():
                grup.setdefault(akar(k), []).extend(pos[t * 3:t * 3 + 3])
            hasil += [(np.min(g, 0), np.max(g, 0)) for g in grup.values()]
        return hasil

    def daun(pusat, r, n):
        verts, faces, warna = [], [], []
        for _ in range(n):
            arah = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized()
            p = pusat + arah * r * random.uniform(0.85, 1.12)
            a = arah.orthogonal().normalized() * r * 0.24
            b = arah.cross(a).normalized() * r * 0.13
            i = len(verts)
            verts += [p - a, p + b, p + a + arah * r * 0.06, p - b]
            faces.append((i, i + 1, i + 2, i + 3))
            warna += [lin(random.choice([0x8fc48a, 0x6fae78, 0xa9d396, 0x5d9a6e]))] * 4
        buat("daun", verts, faces, warna, bahan(kasar=0.6))

    for a, b in komponen(0xb9dcb0):
        u = b - a
        if u.min() > 0.2 and u.max() / u.min() < 1.6:
            daun(ke_b(*((a + b) / 2)), float(u.max()) / 2, 150)

    # ---- lantai kayu per papan ---------------------------------------------------------------
    if ada_papan:
        x0, x1, z, zd = -W / 2 + 0.15, W / 2 - 0.15, -D / 2 + 0.15, D / 2
        while z < zd - 0.01:
            lebar = min(0.24, zd - z)
            x = x0 - random.uniform(0, 1.2)
            while x < x1:
                pj = random.uniform(1.1, 2.4)
                a, b = max(x, x0), min(x + pj, x1)
                if b - a > 0.05:
                    kotak("papan", (a + b) / 2, 0.0, z + lebar / 2, b - a - 0.006, 0.02, lebar - 0.006,
                          random.choice([0xd2a56c, 0xbd8c56, 0xdcb37a, 0xa97a49, 0xc99b63] if maket else [0xe9c98c, 0xdfbb7e, 0xf0d29a, 0xd3ad72, 0xe4c288]),
                          lebar=0, kasar=0.55)
                x += pj
            z += lebar

    # ---- cangkang: alas batu, atap di dinding belakang, pilar, talang, jendela --------------------
    for (cx, cz, ux, uz) in [(0, -D / 2 - 0.05, W + 0.24, 0.1), (-W / 2 - 0.05, 0, 0.1, D), (W / 2 + 0.05, 0, 0.1, D)]:
        panjang = max(ux, uz)
        n = int(panjang / 0.55)
        for k in range(n):
            s = -panjang / 2 + (k + 0.5) * panjang / n
            for tk, y in enumerate((0.11, 0.33)):
                g = 0.13 if tk else 0
                px, pz = (cx + s + g, cz) if ux > uz else (cx, cz + s + g)
                kotak("batu", px, y, pz, panjang / n - 0.015 if ux > uz else ux + 0.04, 0.21, uz + 0.04 if ux > uz else panjang / n - 0.015,
                      random.choice([0xb8a99a, 0xa99a8e, 0xc6b7a6]), lebar=0.02)
    zb = -D / 2 + 0.07
    y0 = TINGGI + 0.07
    if atap == "genteng":
        miring = math.radians(28)
        kolom = int((W + 0.5) / 0.24)
        for sisi in (-1, 1):
            for k in range(kolom):
                x = -(W + 0.5) / 2 + (k + 0.5) * (W + 0.5) / kolom
                for j in range(3):
                    s = (j + 0.5) * 0.19
                    kotak("genteng", x, y0 + 0.3 - s * math.sin(miring) + 0.006 * (3 - j), zb + sisi * s * math.cos(miring),
                          (W + 0.5) / kolom - 0.015, 0.035, 0.215, random.choice(warna_atap),
                          putar=Matrix.Rotation(sisi * miring, 4, "X"), lebar=0, kasar=0.6)
        kotak("bubungan", 0, y0 + 0.33, zb, W + 0.55, 0.09, 0.14, warna_atap[-1], lebar=0.04)
    elif atap == "seng":
        kotak("atap", 0, y0 + 0.1, zb + 0.1, W + 0.4, 0.07, 1.0, warna_atap[0], putar=Matrix.Rotation(math.radians(10), 4, "X"), kasar=0.45)
        for k in range(int((W + 0.4) / 0.3) + 1):
            kotak("rusuk", -(W + 0.4) / 2 + k * (W + 0.4) / int((W + 0.4) / 0.3), y0 + 0.15, zb + 0.1, 0.05, 0.05, 1.0, warna_atap[1],
                  putar=Matrix.Rotation(math.radians(10), 4, "X"), lebar=0, kasar=0.45)
    else:  # panel surya di atas tepian datar
        kotak("tepian", 0, y0 + 0.08, zb + 0.1, W + 0.4, 0.14, 0.85, 0xe9e1d2, lebar=0.03)
        n = int(W / 1.3)
        for k in range(n):
            x = -W / 2 + (k + 0.5) * W / n
            miring = Matrix.Rotation(math.radians(24), 4, "X")
            kotak("panel", x, y0 + 0.42, zb + 0.08, W / n - 0.18, 0.04, 0.72, warna_atap[0], putar=miring, lebar=0, kasar=0.3)
            for g in (-1, 0, 1):
                kotak("kisi", x + g * (W / n - 0.18) / 4, y0 + 0.445, zb + 0.08, 0.015, 0.012, 0.7, 0xb9c4d6, putar=miring, lebar=0)
            kotak("kaki", x, y0 + 0.24, zb - 0.12, 0.08, 0.22, 0.08, 0x8a8f9a, lebar=0)
    if cerobong:
        sx = 0.31 * W * (1 if dekat < 0 else -1)
        kotak("cerobong", sx, y0 + 0.55, zb, 0.45, 0.75, 0.4, 0xd8a27c, lebar=0.02)
        kotak("cerobong-tutup", sx, y0 + 0.96, zb, 0.56, 0.09, 0.5, 0xf2e7d5)
    for s in (-1, 1):
        kotak("pilar", s * (W / 2 - 0.02), TINGGI / 2 + 0.01, -D / 2 - 0.02, 0.24, TINGGI + 0.02, 0.24, 0xf4ead6, lebar=0.03)
    kotak("talang", -dekat * (W / 2 + 0.14), 1.6, -D / 2 + 0.3, 0.08, 3.2, 0.08, 0x7d8794, lebar=0.03, kasar=0.4)

    # jendela: kotak bunga dan kanopi kain bergaris di sisi luar
    for a, b in komponen(0xc5dcef):
        u, c = b - a, (a + b) / 2
        if u[1] < 0.8:
            continue
        sumbu_x = u[0] > u[2]
        lebar = float(max(u[0], u[2]))
        if sumbu_x:
            luar = -1 if c[2] < 0 else 1
            di = lambda s, jauh: (c[0] + s, c[2] + luar * jauh)
            uk = lambda p, q, r: (p, q, r)
            putar = Matrix.Rotation(luar * math.radians(30), 4, "X")
        else:
            luar = -1 if c[0] < 0 else 1
            di = lambda s, jauh: (c[0] + luar * jauh, c[2] + s)
            uk = lambda p, q, r: (r, q, p)
            putar = Matrix.Rotation(luar * math.radians(30), 4, "Y")
        bawah, atas = float(a[1]), float(b[1])
        x, z = di(0, 0.2)
        kotak("kotak-bunga", x, bawah - 0.22, z, *uk(lebar * 0.95, 0.16, 0.18), 0x9a6b48, lebar=0.025)
        for k in range(int(lebar / 0.24)):
            s = -lebar / 2 + 0.13 + k * 0.24
            x, z = di(s, 0.2)
            daun(ke_b(x, bawah - 0.11, z), 0.1, 22)
            for _ in range(3):
                kotak("bunga", x + random.uniform(-0.06, 0.06), bawah - 0.04 + random.uniform(0, 0.05), z + random.uniform(-0.06, 0.06),
                      0.05, 0.05, 0.05, random.choice([0xe3695d, 0xf6c76b, 0xf2b6c1, 0xfffaf0]), lebar=0)
        n = max(3, int(lebar / 0.2))
        for k in range(n):
            s = -lebar / 2 - 0.05 + (k + 0.5) * (lebar + 0.1) / n
            x, z = di(s, 0.33)
            kotak("kanopi", x, atas + 0.14, z, *uk((lebar + 0.1) / n + 0.002, 0.03, 0.5), kain if k % 2 else 0xfff4e4, putar=putar, lebar=0)

    # ---- cahaya sore -------------------------------------------------------------------------
    dunia = bpy.data.worlds.new("senja")
    scene.world = dunia
    dunia.use_nodes = True
    bg = dunia.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = lin(0xa9b4e8 if maket else 0x8f9ae0)
    bg.inputs["Strength"].default_value = 0.8 if maket else 0.75

    def lampu(nama, jenis, hex_, tenaga, pos, **kw):
        l = bpy.data.lights.new(nama, jenis)
        l.color, l.energy = lin(hex_)[:3], tenaga
        for k, v in kw.items():
            setattr(l, k, v)
        o = bpy.data.objects.new(nama, l)
        scene.collection.objects.link(o)
        o.location = pos
        return o

    c, s_ = math.cos(G["ry"]), math.sin(G["ry"])  # gedung berputar: arah matahari dunia ke arah setempat
    arah = ke_b(MATAHARI[0] * c - MATAHARI[2] * s_, MATAHARI[1], MATAHARI[0] * s_ + MATAHARI[2] * c).normalized()
    s = lampu("matahari", "SUN", 0xffb070 if maket else 0xffa25e, 4.0 if maket else 3.4, Vector((0, 0, 10)), angle=math.radians(6 if maket else 4))
    s.rotation_euler = arah.to_track_quat("Z", "Y").to_euler()
    for dx in (-0.26 * W, 0.24 * W):
        lampu(f"hangat{dx}", "POINT", 0xffb866, 60 if maket else 70, ke_b(dx, 2.75, -0.6), shadow_soft_size=0.25)
    kotak("tanah", 0, -0.06, 0, W + 16, 0.08, D + 14, 0xd8c3ae, lebar=0, ke=penghalang)

    # ---- gabung, UV, bake ----------------------------------------------------------------------
    if maket:
        salinan = {}
        for o in ikut:
            asli = o.data.materials[0]
            kunci = (asli.name, jenis_bahan(o.name))
            if kunci not in salinan:
                salinan[kunci] = asli.copy()
                bertekstur(salinan[kunci], kunci[1])
            o.data.materials[0] = salinan[kunci]
    dg = bpy.context.evaluated_depsgraph_get()
    for o in ikut + penghalang:
        if o.modifiers:
            me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
            o.modifiers.clear()
            o.data = me
    bpy.ops.object.select_all(action="DESELECT")
    for o in ikut:
        o.select_set(True)
    bpy.context.view_layer.objects.active = ikut[0]
    bpy.ops.object.join()
    g = bpy.context.view_layer.objects.active
    me = g.data
    # Segitiga berluas nol membuat penyamaan skala pulau UV meledak (atlas tiga gedung sempat hitam), dan sisi bawah
    # di lantai tidak pernah terlihat.
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    buang = [f for f in bm.faces if f.calc_area() < 1e-7 or (f.normal.z < -0.9 and f.calc_center_median().z < 0.03)]
    bmesh.ops.delete(bm, geom=buang, context="FACES")
    bm.to_mesh(me)
    bm.free()
    me.uv_layers["UVMap"].active_render = True
    me.uv_layers.active = me.uv_layers.new(name="bake")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0, area_weight=0.0)
    bpy.ops.uv.pack_islands(margin=0.0015, rotate=True, shape_method="AABB")
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
    me = g.data

    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for tipe in ("HIP", "CUDA", "OPTIX", "ONEAPI"):
        try:
            prefs.compute_device_type = tipe
            prefs.get_devices()
            if any(d.type == tipe for d in prefs.devices):
                for d in prefs.devices:
                    d.use = d.type == tipe
                scene.cycles.device = "GPU"
                break
        except Exception:
            pass
    scene.cycles.samples = SAMPEL
    scene.cycles.max_bounces = 6
    hasil = bpy.data.images.new("bake", UKURAN, UKURAN, alpha=True, float_buffer=True)
    for m in me.materials:
        t = m.node_tree.nodes.new("ShaderNodeTexImage")
        t.image = hasil
        m.node_tree.nodes.active = t
    bpy.ops.object.bake(type="COMBINED", margin=6, use_clear=True)

    # linear -> sRGB 8 bit (dijepit di 1; lengkung nada diberikan komposit situs)
    px = np.empty(UKURAN * UKURAN * 4, np.float32)
    hasil.pixels.foreach_get(px)
    cl = np.clip(px.reshape(-1, 4)[:, :3] * (0.66 if maket else 1.0), 0, 1)  # paparan -0,6 stop, lengkung nada situs menaikkannya lagi
    terisi = float((cl.max(1) > 0.01).mean())
    if terisi < 0.3:
        raise RuntimeError(f"{gid}: atlas hanya {terisi:.0%} terisi, UV rusak")
    srgb = np.where(cl <= 0.0031308, cl * 12.92, 1.055 * np.power(cl, 1 / 2.4) - 0.055)
    simpan = bpy.data.images.new("srgb", UKURAN, UKURAN, alpha=False)
    simpan.pixels.foreach_set(np.concatenate([srgb, np.ones((len(srgb), 1), np.float32)], 1).astype(np.float32).reshape(-1))
    webp = os.path.join(sementara, gid + ".webp")
    simpan.filepath_raw, simpan.file_format = webp, "WEBP"
    simpan.save(quality=72 if maket else 82)  # butiran noise membengkakkan WebP

    # ---- tulis GDG1 ----------------------------------------------------------------------------
    me.calc_loop_triangles()
    nl = len(me.loop_triangles) * 3
    co = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get("co", co)
    nrm = np.empty(len(me.loops) * 3, np.float32)
    me.corner_normals.foreach_get("vector", nrm)
    uvb = np.empty(len(me.loops) * 2, np.float32)
    me.uv_layers["bake"].data.foreach_get("uv", uvb)
    vi = np.empty(nl, np.int32)
    me.loop_triangles.foreach_get("vertices", vi)
    li = np.empty(nl, np.int32)
    me.loop_triangles.foreach_get("loops", li)
    P = co.reshape(-1, 3)[vi][:, [0, 2, 1]] * [1, 1, -1]
    N = nrm.reshape(-1, 3)[li][:, [0, 2, 1]] * [1, 1, -1]
    U = uvb.reshape(-1, 2)[li]
    lo, hi = P.min(0), P.max(0)
    q = np.zeros(nl, dtype=[("p", "<u2", 3), ("n", "i1", 3), ("u", "<u2", 2)])
    q["p"] = np.round((P - lo) / (hi - lo) * 65535)
    q["n"] = np.round(np.clip(N, -1, 1) * 127)
    q["u"] = np.round(np.clip(U, 0, 1) * 65535)
    unik, indeks = np.unique(q, return_inverse=True)
    geo = gzip.compress(unik["p"].tobytes() + unik["n"].tobytes() + unik["u"].tobytes() + indeks.astype("<u4").tobytes(), 9, mtime=0)
    tex = open(webp, "rb").read()
    kepala = json.dumps({"v": 1, "nv": len(unik), "ni": nl, "min": [round(float(v), 5) for v in lo], "max": [round(float(v), 5) for v in hi], "geo": len(geo), "tex": len(tex)}).encode()
    with open(os.path.join(keluar, gid + ".bin"), "wb") as f:
        f.write(b"GDG1" + struct.pack("<I", len(kepala)) + kepala + geo + tex)
    print(f"HASIL {gid}: segitiga {nl // 3} vertex {len(unik)} atlas {terisi:.0%} geo {len(geo) // 1024} KB tekstur {len(tex) // 1024} KB, {time.time() - t0:.0f} s", flush=True)


os.makedirs(keluar, exist_ok=True)
with tempfile.TemporaryDirectory(dir=os.environ.get("BAKE_TMP")) as tmp:
    for gid in PILIH:
        bangun(gid, tmp)
