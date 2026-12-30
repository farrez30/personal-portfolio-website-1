# Cahaya modul lab di-bake di Blender (ADR 0071). Format keluaran sama dengan gedung kampus (GDG1, gedungBake.js).
#   python -I scripts/lab-bake/bangun.py <folder dari ambil.mjs> public/assets/dunia [sampel] [ukuran]
import base64, gzip, json, math, os, struct, sys, tempfile, time
import numpy as np
import bpy, bmesh
from mathutils import Vector

masuk, keluar = sys.argv[1], sys.argv[2]
SAMPEL = int(sys.argv[3]) if len(sys.argv) > 3 else 192
UKURAN = int(sys.argv[4]) if len(sys.argv) > 4 else 2048


def lin(h):
    f = lambda v: v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return tuple(f(((h >> s) & 255) / 255) for s in (16, 8, 0))


def ke_b(p):  # three (y atas) ke Blender (z atas)
    return Vector((p[0], -p[2], p[1]))


def arr(s):
    return np.frombuffer(base64.b64decode(s), dtype=np.float32).reshape(-1, 3)


t0 = time.time()
data = json.load(open(os.path.join(masuk, "lab.json")))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def bahan(nama, pancar=0.0):
    m = bpy.data.materials.new(nama)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    n.clear()
    out = n.new("ShaderNodeOutputMaterial")
    at = n.new("ShaderNodeAttribute")
    at.attribute_name = "col"
    if pancar:
        e = n.new("ShaderNodeEmission")
        e.inputs["Strength"].default_value = pancar
        e.inputs["Color"].default_value = lin(0xffd9a0) + (1.0,)
        l.new(e.outputs[0], out.inputs["Surface"])
    else:
        b = n.new("ShaderNodeBsdfPrincipled")
        b.inputs["Roughness"].default_value = 0.7
        b.inputs["Specular IOR Level"].default_value = 0.3
        # serat halus: tanpa ini dinding dan loker terbaca sebagai plastik satu warna
        ko = n.new("ShaderNodeNewGeometry")
        derau = n.new("ShaderNodeTexNoise")
        derau.inputs["Scale"].default_value = 9.0
        derau.inputs["Detail"].default_value = 6.0
        derau.inputs["Roughness"].default_value = 0.7
        l.new(ko.outputs["Position"], derau.inputs["Vector"])
        rentang = n.new("ShaderNodeMapRange")
        rentang.inputs["From Min"].default_value, rentang.inputs["From Max"].default_value = 0.3, 0.7
        rentang.inputs["To Min"].default_value, rentang.inputs["To Max"].default_value = 0.82, 1.1
        l.new(derau.outputs["Fac"], rentang.inputs["Value"])
        kali = n.new("ShaderNodeVectorMath")
        kali.operation = "SCALE"
        l.new(at.outputs["Color"], kali.inputs[0])
        l.new(rentang.outputs["Result"], kali.inputs["Scale"])
        l.new(kali.outputs["Vector"], b.inputs["Base Color"])
        l.new(b.outputs[0], out.inputs["Surface"])
    return m


B = {"ikut": bahan("kulit"), "penghalang": bahan("halang"), "pancar": bahan("panel", 17.0)}
ikut = []
for i, m in enumerate(data["mesh"]):
    pos, col = arr(m["pos"]), arr(m["col"])
    me = bpy.data.meshes.new(m["nama"])
    me.from_pydata([ke_b(p) for p in pos], [], [(k, k + 1, k + 2) for k in range(0, len(pos), 3)])
    me.update()
    ca = me.color_attributes.new("col", "FLOAT_COLOR", "CORNER")
    ca.data.foreach_set("color", np.concatenate([col, np.ones((len(col), 1), np.float32)], 1).astype(np.float32).reshape(-1))
    me.materials.append(B[m["peran"]])
    o = bpy.data.objects.new(m["nama"], me)
    scene.collection.objects.link(o)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(me)
    bm.free()
    if m["peran"] == "ikut":
        ikut.append(o)

# ---- cahaya: ambien dingin, panel plafon hangat (mesh pemancar), jendela biru bumi --------------
dunia = bpy.data.worlds.new("angkasa")
scene.world = dunia
dunia.use_nodes = True
bg = dunia.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = lin(0x6d7fc4) + (1.0,)
bg.inputs["Strength"].default_value = 0.5


def area(nama, hex_, tenaga, pos, arah, ukuran):
    l = bpy.data.lights.new(nama, "AREA")
    l.color, l.energy, l.size = lin(hex_), tenaga, ukuran
    o = bpy.data.objects.new(nama, l)
    scene.collection.objects.link(o)
    o.location = ke_b(pos)
    o.rotation_euler = ke_b(arah).normalized().to_track_quat("-Z", "Y").to_euler()


j = data["jendela"]
jx, jy, jz = j["pusat"]
area("bumi", 0x4f86ff, 120, (jx, jy, jz - 0.05), (0, -0.3, -1), j["r"] * 2)
# kubah lorong tertutup, jadi dunia tidak masuk: isian lembut dingin di sepanjang lorong
for x in range(-3, 15, 3):
    area(f"isi{x}", 0xffd9ae, 14, (x, -0.2, 0.9), (0, 0, -1), 1.6)

# ---- gabung, UV, bake --------------------------------------------------------------------------
bpy.ops.object.select_all(action="DESELECT")
for o in ikut:
    o.select_set(True)
bpy.context.view_layer.objects.active = ikut[0]
if len(ikut) > 1:
    bpy.ops.object.join()
g = bpy.context.view_layer.objects.active
me = g.data
bm = bmesh.new()
bm.from_mesh(me)
bmesh.ops.triangulate(bm, faces=bm.faces)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_area() < 1e-7], context="FACES")
bm.to_mesh(me)
bm.free()
me.uv_layers.active = me.uv_layers.new(name="bake")
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0, area_weight=0.0)
bpy.ops.uv.pack_islands(margin=0.001, rotate=True, shape_method="AABB")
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
scene.cycles.denoising_use_gpu = False  # OIDN di GPU kehabisan memori saat GPU dipakai program lain
hasil = bpy.data.images.new("bake", UKURAN, UKURAN, alpha=True, float_buffer=True)
for m in me.materials:
    t = m.node_tree.nodes.new("ShaderNodeTexImage")
    t.image = hasil
    m.node_tree.nodes.active = t
bpy.ops.object.bake(type="COMBINED", margin=6, use_clear=True)

px = np.empty(UKURAN * UKURAN * 4, np.float32)
hasil.pixels.foreach_get(px)
cl = np.clip(px.reshape(-1, 4)[:, :3], 0, 1)
terisi = float((cl.max(1) > 0.01).mean())
print(f"rata {cl[cl.max(1) > 0.01].mean():.3f}")
if terisi < 0.3:
    raise RuntimeError(f"atlas hanya {terisi:.0%} terisi, UV rusak")
srgb = np.where(cl <= 0.0031308, cl * 12.92, 1.055 * np.power(cl, 1 / 2.4) - 0.055)
simpan = bpy.data.images.new("srgb", UKURAN, UKURAN, alpha=False)
simpan.pixels.foreach_set(np.concatenate([srgb, np.ones((len(srgb), 1), np.float32)], 1).astype(np.float32).reshape(-1))
os.makedirs(keluar, exist_ok=True)
with tempfile.TemporaryDirectory(dir=os.environ.get("BAKE_TMP")) as tmp:
    webp = os.path.join(tmp, "lab.webp")
    simpan.filepath_raw, simpan.file_format = webp, "WEBP"
    simpan.save(quality=82)
    tex = open(webp, "rb").read()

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
kepala = json.dumps({"v": 1, "nv": len(unik), "ni": nl, "min": [round(float(v), 5) for v in lo], "max": [round(float(v), 5) for v in hi], "geo": len(geo), "tex": len(tex)}).encode()
with open(os.path.join(keluar, "lab.bin"), "wb") as f:
    f.write(b"GDG1" + struct.pack("<I", len(kepala)) + kepala + geo + tex)
print(f"HASIL lab: segitiga {nl // 3} vertex {len(unik)} atlas {terisi:.0%} geo {len(geo) // 1024} KB tekstur {len(tex) // 1024} KB, {time.time() - t0:.0f} s", flush=True)
