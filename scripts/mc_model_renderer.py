"""
Minecraft 1.21.4 Item & Block Model GUI Renderer
------------------------------------------------
Reads 1.21.4 `items/*.json`, `models/**/*.json`, `textures/**/*.png`, and colormaps,
resolves model inheritance, `display.gui` transforms, element rotations, UV mapping,
tint sources (constant, grass, potion, dye, etc.), and rasterizes 32x32 GUI icons
with a software Z-buffer and directional shading.
"""

import io
import math
import threading
from typing import Any
from PIL import Image


def clamp(v: float, lo: float, hi: float) -> float:
    return lo if v < lo else hi if v > hi else v


def unpack_rgb(val: Any) -> tuple[int, int, int]:
    if isinstance(val, (list, tuple)) and len(val) >= 3:
        # Minecraft 1.21.4 allows [r, g, b] floats in 0..1 or ints 0..255
        if all(isinstance(x, (int, float)) and 0.0 <= x <= 1.0 for x in val[:3]) and any(isinstance(x, float) for x in val[:3]):
            return (
                int(clamp(val[0], 0.0, 1.0) * 255),
                int(clamp(val[1], 0.0, 1.0) * 255),
                int(clamp(val[2], 0.0, 1.0) * 255),
            )
        return (int(val[0]) & 255, int(val[1]) & 255, int(val[2]) & 255)
    if isinstance(val, int):
        u = val & 0xFFFFFF
        return ((u >> 16) & 255, (u >> 8) & 255, u & 255)
    return (255, 255, 255)


def mat_mul_vec(m: list[list[float]], v: tuple[float, float, float]) -> tuple[float, float, float]:
    x, y, z = v
    return (
        m[0][0] * x + m[0][1] * y + m[0][2] * z,
        m[1][0] * x + m[1][1] * y + m[1][2] * z,
        m[2][0] * x + m[2][1] * y + m[2][2] * z,
    )


def mat_mul(a: list[list[float]], b: list[list[float]]) -> list[list[float]]:
    return [
        [
            a[r][0] * b[0][c] + a[r][1] * b[1][c] + a[r][2] * b[2][c]
            for c in range(3)
        ]
        for r in range(3)
    ]


def rot_x_mat(deg: float) -> list[list[float]]:
    rad = math.radians(deg)
    c, s = math.cos(rad), math.sin(rad)
    return [[1.0, 0.0, 0.0], [0.0, c, -s], [0.0, s, c]]


def rot_y_mat(deg: float) -> list[list[float]]:
    rad = math.radians(deg)
    c, s = math.cos(rad), math.sin(rad)
    return [[c, 0.0, s], [0.0, 1.0, 0.0], [-s, 0.0, c]]


def rot_z_mat(deg: float) -> list[list[float]]:
    rad = math.radians(deg)
    c, s = math.cos(rad), math.sin(rad)
    return [[c, -s, 0.0], [s, c, 0.0], [0.0, 0.0, 1.0]]


def vec_sub(a: tuple[float, float, float], b: tuple[float, float, float]) -> tuple[float, float, float]:
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def vec_cross(a: tuple[float, float, float], b: tuple[float, float, float]) -> tuple[float, float, float]:
    return (
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    )


def default_uv_for_face(face_name: str, f_min: list[float], f_max: list[float]) -> list[float]:
    x1, y1, z1 = f_min
    x2, y2, z2 = f_max
    if face_name == "north":
        return [16 - x2, 16 - y2, 16 - x1, 16 - y1]
    if face_name == "south":
        return [x1, 16 - y2, x2, 16 - y1]
    if face_name == "west":
        return [z1, 16 - y2, z2, 16 - y1]
    if face_name == "east":
        return [16 - z2, 16 - y2, 16 - z1, 16 - y1]
    if face_name == "up":
        return [x1, z1, x2, z2]
    # down
    return [x1, 16 - z2, x2, 16 - z1]


def face_vertices(face_name: str, f_min: list[float], f_max: list[float]) -> list[tuple[float, float, float]]:
    """Returns 4 corners in [TL, BL, BR, TR] order looking directly at the outer face."""
    x1, y1, z1 = f_min
    x2, y2, z2 = f_max
    if face_name == "north":  # -Z
        return [(x2, y2, z1), (x2, y1, z1), (x1, y1, z1), (x1, y2, z1)]
    if face_name == "south":  # +Z
        return [(x1, y2, z2), (x1, y1, z2), (x2, y1, z2), (x2, y2, z2)]
    if face_name == "west":  # -X
        return [(x1, y2, z1), (x1, y1, z1), (x1, y1, z2), (x1, y2, z2)]
    if face_name == "east":  # +X
        return [(x2, y2, z2), (x2, y1, z2), (x2, y1, z1), (x2, y2, z1)]
    if face_name == "up":  # +Y
        return [(x1, y2, z1), (x1, y2, z2), (x2, y2, z2), (x2, y2, z1)]
    # down (-Y)
    return [(x1, y1, z2), (x1, y1, z1), (x2, y1, z1), (x2, y1, z2)]


def apply_element_rotation(v: tuple[float, float, float], rot: dict | None) -> tuple[float, float, float]:
    if not rot:
        return v
    angle = float(rot.get("angle", 0.0))
    if angle == 0.0:
        return v
    origin = rot.get("origin", [8.0, 8.0, 8.0])
    axis = rot.get("axis", "y")
    rescale = bool(rot.get("rescale", False))

    p = (v[0] - origin[0], v[1] - origin[1], v[2] - origin[2])
    if axis == "x":
        m = rot_x_mat(angle)
    elif axis == "y":
        m = rot_y_mat(angle)
    else:
        m = rot_z_mat(angle)
    p = mat_mul_vec(m, p)

    if rescale:
        factor = 1.0 / max(0.01, abs(math.cos(math.radians(angle))))
        if axis == "x":
            p = (p[0], p[1] * factor, p[2] * factor)
        elif axis == "y":
            p = (p[0] * factor, p[1], p[2] * factor)
        else:
            p = (p[0] * factor, p[1] * factor, p[2])

    return (p[0] + origin[0], p[1] + origin[1], p[2] + origin[2])


def normalize_id(raw_id: str) -> str:
    if not raw_id:
        return ""
    if raw_id.startswith("minecraft:"):
        return raw_id[len("minecraft:"):]
    return raw_id


class ModelRenderer:
    def __init__(self, loader, out_size: int = 32):
        """
        loader must implement:
          - get_json(rel_path: str) -> dict | list | None  (e.g. 'items/diamond.json', 'models/block/stone.json')
          - get_png_bytes(rel_path: str) -> bytes | None   (e.g. 'textures/item/diamond.png')
        """
        self.loader = loader
        self.out_size = out_size
        self._lock = threading.Lock()
        self._model_cache: dict[str, dict] = {}
        self._tex_cache: dict[str, Image.Image | None] = {}
        self._grass_cmap: Image.Image | None = self._load_image("textures/colormap/grass.png")
        self._foliage_cmap: Image.Image | None = self._load_image("textures/colormap/foliage.png")

    def _load_image(self, rel_tex_path: str) -> Image.Image | None:
        with self._lock:
            if rel_tex_path in self._tex_cache:
                return self._tex_cache[rel_tex_path]
        raw = self.loader.get_png_bytes(rel_tex_path)
        if not raw:
            with self._lock:
                self._tex_cache[rel_tex_path] = None
            return None
        try:
            im = Image.open(io.BytesIO(raw)).convert("RGBA")
            # Animated strip (e.g. 16x512 water/lava/prismarine/compass/clock): take top frame
            if im.height > im.width and im.width >= 16:
                im = im.crop((0, 0, im.width, im.width))
            with self._lock:
                self._tex_cache[rel_tex_path] = im
            return im
        except Exception:
            with self._lock:
                self._tex_cache[rel_tex_path] = None
            return None

    def _get_texture_image(self, tex_ref: str) -> Image.Image | None:
        if not tex_ref:
            return None
        if tex_ref.startswith("__syn_"):
            with self._lock:
                return self._tex_cache.get(tex_ref)
        clean = normalize_id(tex_ref)
        if not clean.startswith("textures/"):
            clean = f"textures/{clean}"
        if not clean.endswith(".png"):
            clean = f"{clean}.png"
        return self._load_image(clean)

    def _sample_colormap(self, cmap: Image.Image | None, temp: float, downfall: float, default_rgb: tuple[int, int, int]) -> tuple[int, int, int]:
        if cmap is None:
            return default_rgb
        adj_temp = clamp(temp, 0.0, 1.0)
        adj_rain = clamp(downfall, 0.0, 1.0) * adj_temp
        x = int((1.0 - adj_temp) * (cmap.width - 1))
        y = int((1.0 - adj_rain) * (cmap.height - 1))
        r, g, b, _ = cmap.getpixel((x, y))
        return (r, g, b)

    def resolve_tints(self, tint_defs: list[dict] | None) -> list[tuple[int, int, int]]:
        if not tint_defs:
            return []
        result = []
        for t in tint_defs:
            if not isinstance(t, dict):
                result.append((255, 255, 255))
                continue
            ttype = normalize_id(t.get("type", ""))
            if ttype == "constant":
                result.append(unpack_rgb(t.get("value", -1)))
            elif ttype == "grass":
                temp = float(t.get("temperature", 0.5))
                downfall = float(t.get("downfall", 1.0))
                result.append(self._sample_colormap(self._grass_cmap, temp, downfall, (124, 189, 107)))
            elif ttype in ("potion", "dye", "map_color", "firework", "team"):
                result.append(unpack_rgb(t.get("default", -1)))
            elif ttype == "custom_model_data":
                result.append(unpack_rgb(t.get("default", -1)))
            else:
                result.append(unpack_rgb(t.get("default", t.get("value", -1))))
        return result

    def resolve_item_definition(self, slug: str) -> list[dict]:
        """
        Reads 1.21.4 `items/<slug>.json` and returns a list of renderable directives:
        [{ "kind": "model", "model": "block/stone", "tints": [...] }, { "kind": "special", ... }]
        """
        item_def = self.loader.get_json(f"items/{slug}.json")
        if not item_def or not isinstance(item_def, dict):
            return []
        root_model = item_def.get("model")
        if not root_model:
            return []
        return self._eval_item_model_node(root_model)

    def _eval_item_model_node(self, node: dict | None) -> list[dict]:
        if not node or not isinstance(node, dict):
            return []
        ntype = normalize_id(node.get("type", ""))

        if ntype == "model":
            return [{
                "kind": "model",
                "model": normalize_id(node.get("model", "")),
                "tints": self.resolve_tints(node.get("tints")),
            }]

        if ntype == "composite":
            out = []
            for sub in node.get("models", []):
                out.extend(self._eval_item_model_node(sub))
            return out

        if ntype == "select":
            prop = normalize_id(node.get("property", ""))
            cases = node.get("cases", [])
            if prop == "display_context":
                for c in cases:
                    when = c.get("when")
                    if when == "gui" or (isinstance(when, list) and "gui" in when):
                        return self._eval_item_model_node(c.get("model"))
            if node.get("fallback"):
                return self._eval_item_model_node(node.get("fallback"))
            if cases:
                return self._eval_item_model_node(cases[0].get("model"))
            return []

        if ntype == "condition":
            if node.get("on_false"):
                return self._eval_item_model_node(node.get("on_false"))
            return self._eval_item_model_node(node.get("on_true"))

        if ntype == "range_dispatch":
            if node.get("fallback"):
                return self._eval_item_model_node(node.get("fallback"))
            entries = node.get("entries", [])
            if entries:
                return self._eval_item_model_node(entries[0].get("model"))
            return []

        if ntype == "special":
            return [{
                "kind": "special",
                "base": normalize_id(node.get("base", "")),
                "special": node.get("model", {}),
            }]

        return []

    def resolve_model(self, model_id: str) -> dict | None:
        clean_id = normalize_id(model_id)
        if not clean_id:
            return None
        with self._lock:
            if clean_id in self._model_cache:
                return self._model_cache[clean_id]

        if clean_id.startswith("builtin/"):
            res = {"builtin": clean_id, "textures": {}, "display": {}, "elements": None, "gui_light": "front"}
            with self._lock:
                self._model_cache[clean_id] = res
            return res

        raw = self.loader.get_json(f"models/{clean_id}.json")
        if not raw or not isinstance(raw, dict):
            return None

        parent_res = None
        parent_id = raw.get("parent")
        if parent_id:
            parent_res = self.resolve_model(parent_id)

        merged_textures: dict[str, str] = {}
        merged_display: dict[str, dict] = {}
        elements = None
        gui_light = "side"
        builtin = None

        if parent_res:
            merged_textures.update(parent_res.get("textures", {}))
            for k, v in parent_res.get("display", {}).items():
                merged_display[k] = dict(v)
            elements = parent_res.get("elements")
            gui_light = parent_res.get("gui_light", gui_light)
            builtin = parent_res.get("builtin")

        if "textures" in raw and isinstance(raw["textures"], dict):
            merged_textures.update(raw["textures"])

        if "display" in raw and isinstance(raw["display"], dict):
            for k, v in raw["display"].items():
                if isinstance(v, dict):
                    base_d = dict(merged_display.get(k, {}))
                    base_d.update(v)
                    merged_display[k] = base_d

        if "elements" in raw:
            elements = raw["elements"]
        if "gui_light" in raw:
            gui_light = raw["gui_light"]

        res = {
            "builtin": builtin,
            "textures": merged_textures,
            "display": merged_display,
            "elements": elements,
            "gui_light": gui_light,
        }
        with self._lock:
            self._model_cache[clean_id] = res
        return res

    def _resolve_tex_var(self, tex_name: str, textures: dict[str, str], depth: int = 0) -> str | None:
        if not tex_name or depth > 12:
            return None
        if tex_name.startswith("#"):
            ref = textures.get(tex_name[1:])
            if not ref:
                return None
            return self._resolve_tex_var(ref, textures, depth + 1)
        return tex_name

    def _render_generated_2d(self, model: dict, tints: list[tuple[int, int, int]]) -> Image.Image | None:
        textures = model.get("textures", {})
        layers = []
        for idx in range(8):
            key = f"layer{idx}"
            if key not in textures:
                if idx == 0:
                    continue
                break
            resolved = self._resolve_tex_var(f"#{key}", textures)
            im = self._get_texture_image(resolved) if resolved else None
            if im is None:
                continue
            tint = tints[idx] if idx < len(tints) else None
            if tint and tint != (255, 255, 255):
                im = self._apply_tint(im, tint)
            layers.append(im)

        if not layers:
            return None

        canvas = Image.new("RGBA", (self.out_size, self.out_size), (0, 0, 0, 0))
        for layer in layers:
            resized = layer.resize((self.out_size, self.out_size), Image.NEAREST)
            canvas = Image.alpha_composite(canvas, resized)
        return canvas

    def _apply_tint(self, im: Image.Image, tint: tuple[int, int, int]) -> Image.Image:
        tr, tg, tb = tint
        if (tr, tg, tb) == (255, 255, 255):
            return im
        out = im.copy()
        px = out.load()
        w, h = out.size
        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                if a:
                    px[x, y] = ((r * tr) // 255, (g * tg) // 255, (b * tb) // 255, a)
        return out

    def _render_elements_3d(self, model: dict, tints: list[tuple[int, int, int]]) -> Image.Image | None:
        elements = model.get("elements")
        if not elements:
            return None

        textures = model.get("textures", {})
        gui_disp = model.get("display", {}).get("gui", {})
        # Minecraft default GUI transform when model defines elements without display.gui
        rotation = gui_disp.get("rotation", [0.0, 0.0, 0.0])
        translation = gui_disp.get("translation", [0.0, 0.0, 0.0])
        scale = gui_disp.get("scale", [1.0, 1.0, 1.0])

        # Build GUI transformation matrix: apply Y rotation, then X rotation, then Z rotation
        rx, ry, rz = float(rotation[0]), float(rotation[1]), float(rotation[2])
        sx, sy, sz = float(scale[0]), float(scale[1]), float(scale[2])
        tx, ty, tz = float(translation[0]), float(translation[1]), float(translation[2])

        rot_mat = mat_mul(rot_z_mat(rz), mat_mul(rot_x_mat(rx), rot_y_mat(ry)))

        def to_gui(v: tuple[float, float, float]) -> tuple[float, float, float]:
            # Center [0..16] at origin, scale, rotate, translate
            cx = (v[0] - 8.0) * sx
            cy = (v[1] - 8.0) * sy
            cz = (v[2] - 8.0) * sz
            px, py, pz = mat_mul_vec(rot_mat, (cx, cy, cz))
            return (px + tx, py + ty, pz + tz)

        size = self.out_size
        unit_px = size / 16.0  # 16 model units fill the slot
        half = size / 2.0

        # Z-buffer: larger z = closer to camera (+Z points out of screen)
        zbuf = [[-1e9] * size for _ in range(size)]
        cbuf = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        cpx = cbuf.load()

        gui_light = model.get("gui_light", "side")
        if gui_light == "front":
            face_shades = {"up": 1.0, "down": 0.9, "north": 1.0, "south": 1.0, "east": 0.95, "west": 0.95}
        else:
            face_shades = {"up": 1.0, "north": 0.82, "south": 0.82, "west": 0.68, "east": 0.68, "down": 0.52}

        drawn_any = False

        for elem in elements:
            f_min = elem.get("from", [0.0, 0.0, 0.0])
            f_max = elem.get("to", [16.0, 16.0, 16.0])
            elem_rot = elem.get("rotation")
            use_shade = elem.get("shade", True)
            faces = elem.get("faces", {})

            for fname, fdata in faces.items():
                if not isinstance(fdata, dict):
                    continue
                tex_ref = self._resolve_tex_var(fdata.get("texture", ""), textures)
                tex_im = self._get_texture_image(tex_ref) if tex_ref else None
                if tex_im is None:
                    continue

                verts_model = face_vertices(fname, f_min, f_max)
                verts_gui = [to_gui(apply_element_rotation(v, elem_rot)) for v in verts_model]

                # Cross-section / thin planes (e.g., leaves, grass cross) vs solid faces:
                # Compute screen-space normal Z for backface culling
                e1 = vec_sub(verts_gui[1], verts_gui[0])
                e2 = vec_sub(verts_gui[2], verts_gui[0])
                norm = vec_cross(e1, e2)
                if norm[2] <= 1e-6:
                    continue

                uv = fdata.get("uv") or default_uv_for_face(fname, f_min, f_max)
                u1, v1, u2, v2 = float(uv[0]), float(uv[1]), float(uv[2]), float(uv[3])
                # 4 UV corners matching [TL, BL, BR, TR]
                uv_corners = [(u1, v1), (u1, v2), (u2, v2), (u2, v1)]
                uv_rot = int(fdata.get("rotation", 0)) % 360
                rot_steps = (uv_rot // 90) % 4
                if rot_steps:
                    uv_corners = uv_corners[rot_steps:] + uv_corners[:rot_steps]

                tint_idx = fdata.get("tintindex", -1)
                tint = tints[tint_idx] if (isinstance(tint_idx, int) and 0 <= tint_idx < len(tints)) else (255, 255, 255)
                shade = face_shades.get(fname, 0.85) if use_shade else 1.0

                # Project to pixel coords (Y points up in MC, down in image)
                pts = [
                    (half + vg[0] * unit_px, half - vg[1] * unit_px, vg[2])
                    for vg in verts_gui
                ]

                tw, th = tex_im.size
                tpx = tex_im.load()

                # Rasterize 2 triangles: (0,1,2) and (0,2,3)
                for i0, i1, i2 in ((0, 1, 2), (0, 2, 3)):
                    p0, p1, p2 = pts[i0], pts[i1], pts[i2]
                    uv0, uv1, uv2 = uv_corners[i0], uv_corners[i1], uv_corners[i2]

                    min_x = max(0, int(math.floor(min(p0[0], p1[0], p2[0]))))
                    max_x = min(size - 1, int(math.ceil(max(p0[0], p1[0], p2[0]))))
                    min_y = max(0, int(math.floor(min(p0[1], p1[1], p2[1]))))
                    max_y = min(size - 1, int(math.ceil(max(p0[1], p1[1], p2[1]))))

                    denom = (p1[1] - p2[1]) * (p0[0] - p2[0]) + (p2[0] - p1[0]) * (p0[1] - p2[1])
                    if abs(denom) < 1e-8:
                        continue

                    for py in range(min_y, max_y + 1):
                        cy = py + 0.5
                        for px in range(min_x, max_x + 1):
                            cx = px + 0.5
                            w0 = ((p1[1] - p2[1]) * (cx - p2[0]) + (p2[0] - p1[0]) * (cy - p2[1])) / denom
                            w1 = ((p2[1] - p0[1]) * (cx - p2[0]) + (p0[0] - p2[0]) * (cy - p2[1])) / denom
                            w2 = 1.0 - w0 - w1
                            if w0 < -1e-4 or w1 < -1e-4 or w2 < -1e-4:
                                continue

                            z = w0 * p0[2] + w1 * p1[2] + w2 * p2[2]
                            if z <= zbuf[py][px]:
                                continue

                            su = w0 * uv0[0] + w1 * uv1[0] + w2 * uv2[0]
                            sv = w0 * uv0[1] + w1 * uv1[1] + w2 * uv2[1]
                            tx_i = int((su / 16.0) * tw) % tw
                            ty_i = int((sv / 16.0) * th) % th
                            r, g, b, a = tpx[tx_i, ty_i]
                            if a < 16:
                                continue

                            zbuf[py][px] = z
                            r = int(((r * tint[0]) / 255.0) * shade)
                            g = int(((g * tint[1]) / 255.0) * shade)
                            b = int(((b * tint[2]) / 255.0) * shade)
                            cpx[px, py] = (
                                255 if r > 255 else r,
                                255 if g > 255 else g,
                                255 if b > 255 else b,
                                a,
                            )
                            drawn_any = True

        return cbuf if drawn_any else None

    def _render_special(self, directive: dict, slug: str) -> Image.Image | None:
        special = directive.get("special", {})
        stype = normalize_id(special.get("type", ""))
        base_id = directive.get("base", "")

        # Special chest / shulker / bed / head rendering using entity textures or base cube
        if stype in ("chest", "trapped_chest", "ender_chest"):
            tex_name = normalize_id(special.get("texture", ""))
            if not tex_name:
                tex_name = "ender" if "ender" in slug else ("trapped" if "trapped" in slug else "normal")
            if not tex_name.startswith("chest/"):
                tex_name = f"chest/{tex_name}"
            ent_im = self._load_image(f"textures/entity/{tex_name}.png")
            if ent_im is not None:
                return self._render_synthetic_chest(ent_im)

        if stype == "shulker_box":
            tex_name = normalize_id(special.get("texture", ""))
            if not tex_name:
                tex_name = "shulker"
            if not tex_name.startswith("shulker/"):
                tex_name = f"shulker/{tex_name}"
            ent_im = self._load_image(f"textures/entity/{tex_name}.png")
            if ent_im is not None:
                return self._render_synthetic_box_from_entity(ent_im, (16, 0, 32, 16), (0, 16, 16, 32))

        if stype == "bed":
            tex_name = normalize_id(special.get("texture", ""))
            if tex_name and not tex_name.startswith("bed/"):
                tex_name = f"bed/{tex_name}"
            ent_im = self._load_image(f"textures/entity/{tex_name}.png") if tex_name else None
            if ent_im is not None:
                top_crop = ent_im.crop((6, 6, 22, 22))
                side_crop = ent_im.crop((0, 6, 6, 22))
                return self._render_synthetic_bed(top_crop, side_crop)

        if stype == "decorated_pot":
            ent_im = self._load_image("textures/entity/decorated_pot/decorated_pot_side.png")
            if ent_im is not None:
                return self._render_synthetic_cube_from_tile(ent_im, ent_im)

        if stype == "trident":
            im = self._load_image("textures/item/trident.png")
            if im is not None:
                return im.resize((self.out_size, self.out_size), Image.NEAREST)

        if stype == "shield":
            im = self._load_image("textures/entity/shield_base_nopattern.png")
            if im is not None:
                front = im.crop((1, 1, 13, 23))
                canvas = Image.new("RGBA", (self.out_size, self.out_size), (0, 0, 0, 0))
                scaled = front.resize((int(self.out_size * 0.56), int(self.out_size * 0.9)), Image.NEAREST)
                canvas.paste(scaled, ((self.out_size - scaled.width) // 2, (self.out_size - scaled.height) // 2))
                return canvas

        if stype == "banner":
            # Render clean banner rectangle in base color
            color = normalize_id(special.get("color", "white"))
            wool = self._load_image(f"textures/block/{color}_wool.png")
            if wool is not None:
                canvas = Image.new("RGBA", (self.out_size, self.out_size), (0, 0, 0, 0))
                tile = wool.resize((self.out_size // 2, int(self.out_size * 0.85)), Image.NEAREST)
                canvas.paste(tile, (self.out_size // 4, 2))
                return canvas

        if stype == "head":
            kind = normalize_id(special.get("kind", "player"))
            head_candidates = {
                "skeleton": ["textures/entity/skeleton/skeleton.png"],
                "wither_skeleton": ["textures/entity/skeleton/wither_skeleton.png"],
                "zombie": ["textures/entity/zombie/zombie.png"],
                "creeper": ["textures/entity/creeper/creeper.png"],
                "piglin": ["textures/entity/piglin/piglin.png"],
                "dragon": ["textures/entity/enderdragon/dragon.png"],
                "player": ["textures/entity/player/wide/steve.png", "textures/entity/steve.png"],
            }.get(kind, ["textures/entity/player/wide/steve.png"])
            ent_im = None
            for cand in head_candidates:
                ent_im = self._load_image(cand)
                if ent_im is not None:
                    break
            if ent_im is not None:
                face = ent_im.crop((8, 8, 16, 16))
                top = ent_im.crop((8, 0, 16, 8))
                side = ent_im.crop((16, 8, 24, 16))
                return self._render_synthetic_cube_from_faces(top, face, side, scale_val=0.55)

        if stype == "conduit":
            ent_im = self._load_image("textures/entity/conduit/base.png")
            if ent_im is not None:
                tile = ent_im.crop((8, 8, 16, 16))
                return self._render_synthetic_cube_from_tile(tile, tile)

        # Fallback: try base model particle/texture
        if base_id:
            m = self.resolve_model(base_id)
            if m:
                res = self._render_model_dict(m, [])
                if res:
                    return res
                part = self._resolve_tex_var("#particle", m.get("textures", {}))
                im = self._get_texture_image(part) if part else None
                if im:
                    return self._render_synthetic_cube_from_tile(im, im)
        return None

    def _render_synthetic_chest(self, ent_im: Image.Image) -> Image.Image:
        top = ent_im.crop((14, 0, 28, 14))
        front = Image.new("RGBA", (14, 14), (0, 0, 0, 0))
        front.paste(ent_im.crop((14, 14, 28, 19)), (0, 0))
        front.paste(ent_im.crop((14, 33, 28, 42)), (0, 5))
        latch = ent_im.crop((1, 1, 3, 5))
        front.paste(latch, (6, 3))
        side = Image.new("RGBA", (14, 14), (0, 0, 0, 0))
        side.paste(ent_im.crop((0, 14, 14, 19)), (0, 0))
        side.paste(ent_im.crop((0, 33, 14, 42)), (0, 5))
        return self._render_synthetic_cube_from_faces(top, front, side)

    def _render_synthetic_box_from_entity(self, ent_im: Image.Image, top_box: tuple[int, int, int, int], side_box: tuple[int, int, int, int]) -> Image.Image:
        return self._render_synthetic_cube_from_tile(ent_im.crop(top_box), ent_im.crop(side_box))

    def _render_synthetic_cube_from_tile(self, top_im: Image.Image, side_im: Image.Image) -> Image.Image:
        return self._render_synthetic_cube_from_faces(top_im, side_im, side_im)

    def _render_synthetic_bed(self, top_im: Image.Image, side_im: Image.Image) -> Image.Image:
        tid = threading.get_ident()
        k_top = f"__syn_bed_top_{tid}__"
        k_side = f"__syn_bed_side_{tid}__"
        with self._lock:
            self._tex_cache[k_top] = top_im
            self._tex_cache[k_side] = side_im
        synthetic = {
            "gui_light": "side",
            "display": {"gui": {"rotation": [30, 225, 0], "translation": [0, 0, 0], "scale": [0.625, 0.625, 0.625]}},
            "textures": {"up": k_top, "side": k_side},
            "elements": [{
                "from": [1, 3, 0],
                "to": [15, 9, 16],
                "faces": {
                    "up": {"uv": [0, 0, 16, 16], "texture": "#up"},
                    "north": {"uv": [0, 0, 16, 16], "texture": "#side"},
                    "south": {"uv": [0, 0, 16, 16], "texture": "#side"},
                    "east": {"uv": [0, 0, 16, 16], "texture": "#side"},
                    "west": {"uv": [0, 0, 16, 16], "texture": "#side"},
                    "down": {"uv": [0, 0, 16, 16], "texture": "#up"},
                },
            }],
        }
        return self._render_elements_3d(synthetic, []) or top_im.resize((self.out_size, self.out_size), Image.NEAREST)

    def _render_synthetic_cube_from_faces(self, top_im: Image.Image, front_im: Image.Image, side_im: Image.Image, scale_val: float = 0.625) -> Image.Image:
        tid = threading.get_ident()
        k_top = f"__syn_top_{tid}__"
        k_front = f"__syn_front_{tid}__"
        k_side = f"__syn_side_{tid}__"
        with self._lock:
            self._tex_cache[k_top] = top_im
            self._tex_cache[k_front] = front_im
            self._tex_cache[k_side] = side_im
        synthetic = {
            "gui_light": "side",
            "display": {"gui": {"rotation": [30, 225, 0], "translation": [0, 0, 0], "scale": [scale_val, scale_val, scale_val]}},
            "textures": {"up": k_top, "front": k_front, "side": k_side},
            "elements": [{
                "from": [0, 0, 0],
                "to": [16, 16, 16],
                "faces": {
                    "up": {"uv": [0, 0, 16, 16], "texture": "#up"},
                    "north": {"uv": [0, 0, 16, 16], "texture": "#front"},
                    "south": {"uv": [0, 0, 16, 16], "texture": "#front"},
                    "east": {"uv": [0, 0, 16, 16], "texture": "#side"},
                    "west": {"uv": [0, 0, 16, 16], "texture": "#side"},
                    "down": {"uv": [0, 0, 16, 16], "texture": "#up"},
                },
            }],
        }
        return self._render_elements_3d(synthetic, []) or top_im.resize((self.out_size, self.out_size), Image.NEAREST)

    def _render_model_dict(self, model: dict, tints: list[tuple[int, int, int]]) -> Image.Image | None:
        if model.get("elements"):
            return self._render_elements_3d(model, tints)
        # Generated 2D item model
        if model.get("builtin") == "builtin/generated" or any(k.startswith("layer") for k in model.get("textures", {})):
            return self._render_generated_2d(model, tints)
        return None

    def render_item(self, slug: str, fallback_tex_rel: str | None = None) -> Image.Image | None:
        directives = self.resolve_item_definition(slug)
        canvas = None

        for d in directives:
            layer = None
            if d["kind"] == "model":
                model = self.resolve_model(d["model"])
                if model:
                    layer = self._render_model_dict(model, d.get("tints", []))
            elif d["kind"] == "special":
                layer = self._render_special(d, slug)

            if layer is not None:
                if canvas is None:
                    canvas = layer
                else:
                    canvas = Image.alpha_composite(canvas, layer)

        if canvas is not None:
            return canvas

        # Fallback to direct model lookup if 1.21.4 items/*.json is absent
        for candidate in (f"item/{slug}", f"block/{slug}"):
            model = self.resolve_model(candidate)
            if model:
                layer = self._render_model_dict(model, [])
                if layer is not None:
                    return layer

        if fallback_tex_rel:
            im = self._load_image(fallback_tex_rel)
            if im is not None:
                return im.resize((self.out_size, self.out_size), Image.NEAREST)
        return None
