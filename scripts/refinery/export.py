"""
Render and export every refinery hero asset from private/refinery.blend (scene "Refinery").

Run:   blender -b private/refinery.blend -P scripts/refinery/export.py -- --out <dir>
or, inside a running Blender (MCP):  exec(open(PATH).read(), {"__name__": "__main__", "ARGS": ["--out", DIR]})

Writes to <dir>:
  refinery-{theme}-back.png    static parts (belt, rails, pile, gold stack); front parts cast shadows but aren't seen
  refinery-{theme}-fore.png    parts in front of moving blocks (beams, front posts, press, PHI panel, hopper); rest held out
  refinery-{theme}-still.png   everything, blocks frozen mid-flow (the fallback)
  refinery-{theme}-matcaps.png one row of 128 px matcap cells, in LOOKS order
  refinery.json                camera + belt + stations in Three.js Y-up coordinates
All renders have a transparent background (the floor is a shadow catcher), so they sit on either theme's page colour.
Then run `node scripts/refinery/encode.mjs <dir>` to write the web formats into public/hero/.
"""
import bpy, bmesh, json, os, sys
from mathutils import Matrix, Vector

LOOKS = ["raw", "rawDark", "bronze", "silver", "gold", "glass", "frost"]
LOOK_MATERIALS = {"raw": "R_Raw", "rawDark": "R_Raw2", "bronze": "R_Bronze", "silver": "R_Silver",
                  "gold": "R_Gold", "glass": "R_Glass", "frost": "R_Frost"}
CELL = 128
W, H = 960, 1056
THEMES = {
    "light": {"key": 4200.0},
    "dark": {"key": 3200.0},
}
# Which objects sit in front of the moving blocks (seen from the camera, which looks from -Y)
FORE_NAMES = ("DedupeBeam", "DedupeStrip", "DedupeSheet", "DedupePost-1.25", "PHIBeam", "PHIStrip", "PHIPanel",
              "PHIPost-1.25", "PressPost-1.25", "PressHead", "PressRam", "PressPlate", "Hopper")
MOVING_PREFIXES = ("Bz", "Pressed", "Sv", "Au", "Fall", "DupGhost", "DupKeep", "Misshapen")


def args():
    a = globals().get("ARGS") or (sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    out = a[a.index("--out") + 1] if "--out" in a else os.path.join(os.path.dirname(bpy.data.filepath), "refinery-out")
    os.makedirs(out, exist_ok=True)
    return out


def classify(o):
    if o.name in FORE_NAMES:
        return "fore"
    if o.name.startswith(MOVING_PREFIXES):
        return "moving"
    if o.name.startswith("Matcap"):
        return "matcap"
    if o.type == "MESH":
        return "static"
    return "other"


def setup(sc):
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 128
    sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    sc.cycles.film_transparent_glass = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.resolution_percentage = 100
    floor = sc.objects.get("Floor")
    if floor:
        floor.is_shadow_catcher = True


def set_theme(sc, theme):
    sc.objects["Key"].data.energy = THEMES[theme]["key"]


def show(sc, kinds_camera, kinds_shadow=(), holdout=()):
    """kinds_camera: seen by camera; kinds_shadow: invisible to camera but still cast shadows/reflections;
    holdout: rendered as transparent cut-outs (they block what's behind them)."""
    for o in sc.objects:
        k = classify(o)
        if k == "other":
            continue
        if o.name == "Floor":
            o.hide_render = False
            o.is_holdout = False
            o.visible_camera = True
            continue
        if k in kinds_camera or k in kinds_shadow or k in holdout:
            o.hide_render = False
            o.visible_camera = k in kinds_camera or k in holdout
            o.is_holdout = k in holdout
        else:
            o.hide_render = True
            o.is_holdout = False


def render(sc, path, w=W, h=H):
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True, scene=sc.name)


def matcaps(sc, out, theme):
    """Render a sphere of each look through a camera with the scene camera's rotation, then pack them in a row."""
    cam = sc.camera
    tgt = sc.objects["CamTarget"].location.copy()
    md = bpy.data.cameras.new("MatcapCam"); md.type = "ORTHO"; md.ortho_scale = 1.0
    mc = bpy.data.objects.new("MatcapCam", md); sc.collection.objects.link(mc)
    mc.matrix_world = Matrix.Translation(tgt) @ cam.matrix_world.to_3x3().to_4x4() @ Matrix.Translation((0, 0, 30))
    me = bpy.data.meshes.new("MatcapSphere"); bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=96, v_segments=48, radius=0.5)
    bm.to_mesh(me); bm.free()
    for poly in me.polygons: poly.use_smooth = True
    sph = bpy.data.objects.new("MatcapSphere", me); sc.collection.objects.link(sph); sph.location = tgt
    floor = sc.objects.get("Floor")
    prev_cam = sc.camera
    sc.camera = mc
    for o in sc.objects:
        if o.type == "MESH" and o is not sph:
            o.hide_render = True
    cells = []
    for look in LOOKS:
        sph.data.materials.clear(); sph.data.materials.append(bpy.data.materials[LOOK_MATERIALS[look]])
        p = os.path.join(out, f"_matcap-{theme}-{look}.png")
        render(sc, p, CELL, CELL)
        cells.append(p)
    sc.camera = prev_cam
    bpy.data.objects.remove(sph, do_unlink=True); bpy.data.objects.remove(mc, do_unlink=True)
    if floor:
        floor.hide_render = False
    # pack into one row
    atlas = bpy.data.images.new(f"atlas-{theme}", CELL * len(LOOKS), CELL, alpha=True)
    px = [0.0] * (CELL * len(LOOKS) * CELL * 4)
    for i, p in enumerate(cells):
        img = bpy.data.images.load(p); src = list(img.pixels)
        for y in range(CELL):
            row = (y * CELL * len(LOOKS) + i * CELL) * 4
            px[row:row + CELL * 4] = src[y * CELL * 4:(y + 1) * CELL * 4]
        bpy.data.images.remove(img); os.remove(p)
    atlas.pixels = px
    atlas.filepath_raw = os.path.join(out, f"refinery-{theme}-matcaps.png"); atlas.file_format = "PNG"; atlas.save()
    bpy.data.images.remove(atlas)


def to_three(v):
    return [round(v.x, 5), round(v.z, 5), round(-v.y, 5)]


def export_json(sc, out):
    cam = sc.camera
    C = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))           # Blender Z-up -> Three Y-up
    q = (C @ cam.matrix_world.to_3x3()).to_quaternion()
    track = sc.objects["Track"]
    top = track.location.z + track.scale.z / 2
    hopper = sc.objects["Hopper"]
    mouth = Vector((hopper.location.x, hopper.location.y, hopper.location.z - 0.55))
    data = {
        "camera": {"orthoScale": round(cam.data.ortho_scale, 5), "aspect": round(W / H, 5), "fit": "height",
                   "position": to_three(cam.matrix_world.translation), "quaternion": [round(q.x, 6), round(q.y, 6), round(q.z, 6), round(q.w, 6)]},
        "belt": {"topY": round(top, 5), "lanes": [0.6, 0.0, -0.6], "startX": -6.9, "endX": 5.9},
        "stations": {"hopper": to_three(mouth), "dedupeX": sc.objects["DedupeBeam"].location.x,
                     "pressX": sc.objects["PressHead"].location.x, "phiX": sc.objects["PHIBeam"].location.x},
        "block": 0.34,
        "looks": LOOKS,
        "matcapCell": CELL,
    }
    with open(os.path.join(out, "refinery.json"), "w") as f:
        json.dump(data, f, indent=2)


def main():
    out = args()
    sc = bpy.data.scenes["Refinery"]
    if bpy.context.window:
        bpy.context.window.scene = sc
    setup(sc)
    for theme in THEMES:
        set_theme(sc, theme)
        show(sc, ("static",), kinds_shadow=("fore",))
        render(sc, os.path.join(out, f"refinery-{theme}-back.png"))
        show(sc, ("fore",), holdout=("static",))
        sc.objects["Floor"].hide_render = True
        render(sc, os.path.join(out, f"refinery-{theme}-fore.png"))
        show(sc, ("static", "fore", "moving"))
        render(sc, os.path.join(out, f"refinery-{theme}-still.png"))
        matcaps(sc, out, theme)
    export_json(sc, out)
    return out


if __name__ == "__main__":
    print("refinery export ->", main())
