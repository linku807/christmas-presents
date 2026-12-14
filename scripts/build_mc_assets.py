"""
Minecraft 1.21.4 전 종 아이템 모델 기반 인벤토리 아이콘 & 스프라이트 시트 빌더
--------------------------------------------------------------------------------
1.21.4 클라이언트 리소스(items/*.json, models/**/*.json, textures/**/*.png, colormap)를 읽어
GUI 변환(display.gui)과 색조(tints)를 적용한 32x32 인벤토리 아이콘을 렌더링하고
오프라인 스프라이트 시트(assets/mc-sprite.png)와 카탈로그 JS를 생성합니다.

사용법:
  python scripts/build_mc_assets.py
  python scripts/build_mc_assets.py --jar "C:/path/to/1.21.4.jar"
"""

import argparse
import concurrent.futures
import json
import math
import tempfile
import threading
import urllib.request
import zipfile
from pathlib import Path
from typing import Any
from PIL import Image

from mc_model_renderer import ModelRenderer

VERSION = "1.21.4"
ROOT = Path(__file__).resolve().parent.parent
ASSETS_DIR = ROOT / "assets"
JS_DIR = ROOT / "js"

MC_DATA_ITEMS_URL = f"https://raw.githubusercontent.com/PrismarineJS/minecraft-data/master/data/pc/{VERSION}/items.json"
MC_ASSETS_TEX_URL = f"https://raw.githubusercontent.com/PrismarineJS/minecraft-assets/master/data/{VERSION}/items_textures.json"
MC_ASSET_CLOUD_BASE = f"https://assets.mcasset.cloud/{VERSION}/assets/minecraft"


def fetch_bytes(url: str, timeout: int = 12) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": "WinterCraftTree-Builder/2.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


class OnlineAssetLoader:
    """Fetches assets from mcasset.cloud with a local temp-dir cache."""

    def __init__(self, version: str):
        self.base = f"https://assets.mcasset.cloud/{version}/assets/minecraft"
        self.cache_dir = Path(tempfile.gettempdir()) / f"mc_assets_cache_{version}"
        self.cache_dir.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        self._mem_json: dict[str, Any] = {}
        self._mem_bytes: dict[str, bytes | None] = {}

    def _fetch_cached(self, rel_path: str) -> bytes | None:
        with self._lock:
            if rel_path in self._mem_bytes:
                return self._mem_bytes[rel_path]

        cache_file = self.cache_dir / rel_path
        miss_marker = self.cache_dir / f"{rel_path}.404"
        if cache_file.exists():
            data = cache_file.read_bytes()
            with self._lock:
                self._mem_bytes[rel_path] = data
            return data
        if miss_marker.exists():
            with self._lock:
                self._mem_bytes[rel_path] = None
            return None

        url = f"{self.base}/{rel_path}"
        try:
            data = fetch_bytes(url, timeout=10)
            with self._lock:
                cache_file.parent.mkdir(parents=True, exist_ok=True)
                cache_file.write_bytes(data)
                self._mem_bytes[rel_path] = data
            return data
        except Exception:
            with self._lock:
                miss_marker.parent.mkdir(parents=True, exist_ok=True)
                miss_marker.write_bytes(b"")
                self._mem_bytes[rel_path] = None
            return None

    def get_json(self, rel_path: str):
        with self._lock:
            if rel_path in self._mem_json:
                return self._mem_json[rel_path]
        raw = self._fetch_cached(rel_path)
        if not raw:
            with self._lock:
                self._mem_json[rel_path] = None
            return None
        try:
            parsed = json.loads(raw.decode("utf-8"))
            with self._lock:
                self._mem_json[rel_path] = parsed
            return parsed
        except Exception:
            with self._lock:
                self._mem_json[rel_path] = None
            return None

    def get_png_bytes(self, rel_path: str) -> bytes | None:
        return self._fetch_cached(rel_path)


class JarAssetLoader:
    """Reads 1.21.4 assets directly from a local Minecraft client JAR."""

    def __init__(self, jar_path: Path):
        self.zf = zipfile.ZipFile(jar_path, "r")
        self.names = set(self.zf.namelist())
        self._mem_json: dict[str, Any] = {}

    def get_json(self, rel_path: str):
        if rel_path in self._mem_json:
            return self._mem_json[rel_path]
        full = f"assets/minecraft/{rel_path}"
        if full not in self.names:
            self._mem_json[rel_path] = None
            return None
        try:
            parsed = json.loads(self.zf.read(full).decode("utf-8"))
            self._mem_json[rel_path] = parsed
            return parsed
        except Exception:
            self._mem_json[rel_path] = None
            return None

    def get_png_bytes(self, rel_path: str) -> bytes | None:
        full = f"assets/minecraft/{rel_path}"
        if full not in self.names:
            return None
        return self.zf.read(full)


def normalize_tex_relpath(tex_value: str) -> str | None:
    if not tex_value:
        return None
    val = tex_value.replace("minecraft:", "")
    if not val.startswith("textures/"):
        val = f"textures/{val}"
    val = val.replace("textures/items/", "textures/item/")
    val = val.replace("textures/blocks/", "textures/block/")
    if not val.endswith(".png"):
        val = f"{val}.png"
    return val


def load_items_metadata(loader):
    ko_lang = loader.get_json("lang/ko_kr.json") or {}
    en_lang = loader.get_json("lang/en_us.json") or {}

    if isinstance(loader, JarAssetLoader):
        items = []
        seen = set()
        for key, en_name in en_lang.items():
            if not (key.startswith("item.minecraft.") or key.startswith("block.minecraft.")):
                continue
            parts = key.split(".")
            if len(parts) != 3:
                continue
            slug = parts[2]
            if slug in seen or slug == "air":
                continue
            seen.add(slug)
            items.append({
                "id": f"minecraft:{slug}",
                "slug": slug,
                "name": ko_lang.get(key, en_name),
                "enName": en_name,
                "maxStack": 64,
                "texRel": f"textures/item/{slug}.png",
            })
        items.sort(key=lambda x: x["id"])
        return items

    print(f"Downloading item catalog metadata for Minecraft {VERSION}...")
    items_raw = json.loads(fetch_bytes(MC_DATA_ITEMS_URL).decode("utf-8"))
    tex_list = json.loads(fetch_bytes(MC_ASSETS_TEX_URL).decode("utf-8"))

    tex_map = {}
    for entry in tex_list:
        if isinstance(entry, dict) and entry.get("name"):
            rel = normalize_tex_relpath(entry.get("texture"))
            if rel:
                tex_map[entry["name"]] = rel

    items = []
    for it in items_raw:
        slug = it["name"]
        if slug == "air":
            continue
        ko_name = (
            ko_lang.get(f"item.minecraft.{slug}")
            or ko_lang.get(f"block.minecraft.{slug}")
            or it.get("displayName", slug)
        )
        tex_rel = tex_map.get(slug) or f"textures/item/{slug}.png"
        items.append({
            "id": f"minecraft:{slug}",
            "slug": slug,
            "name": ko_name,
            "enName": it.get("displayName", slug),
            "maxStack": it.get("stackSize", 64),
            "texRel": tex_rel,
            "cdnUrl": f"{MC_ASSET_CLOUD_BASE}/{tex_rel}",
        })

    # Pre-warm item definitions in parallel for fast model rendering
    print(f"Pre-fetching {len(items)} 1.21.4 item definitions...")
    with concurrent.futures.ThreadPoolExecutor(max_workers=24) as pool:
        list(pool.map(lambda it: loader.get_json(f"items/{it['slug']}.json"), items))

    return items


def build_outputs(items, loader):
    ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    JS_DIR.mkdir(parents=True, exist_ok=True)

    # 1) 전자 (온라인 CDN 지연 로딩 버전) JS 유지/갱신
    online_payload = [
        {
            "id": it["id"],
            "name": it["name"],
            "enName": it["enName"],
            "maxStack": it["maxStack"],
            "iconUrl": it.get("cdnUrl") or f"{MC_ASSET_CLOUD_BASE}/{it['texRel']}",
        }
        for it in items
    ]
    online_js = (
        "// Auto-generated: Online CDN Lazy-Load Minecraft Items\n"
        f"window.MC_ITEMS_ONLINE = {json.dumps(online_payload, ensure_ascii=False)};\n"
    )
    (JS_DIR / "mc-items-online.js").write_text(online_js, encoding="utf-8")

    # 2) 후자 (1.21.4 모델 기반 32x32 오프라인 스프라이트 시트) 렌더링
    cell = 32
    cols = 40
    renderer = ModelRenderer(loader, out_size=cell)

    print("Rendering 1.21.4 item & block models (with GUI transforms and tints)...")

    def render_one(it):
        im = renderer.render_item(it["slug"], fallback_tex_rel=it["texRel"])
        if im is None:
            im = renderer.render_item(it["slug"], fallback_tex_rel=f"textures/block/{it['slug']}.png")
        return (it, im)

    with concurrent.futures.ThreadPoolExecutor(max_workers=20) as pool:
        rendered_images = list(pool.map(render_one, items))

    packed_count = sum(1 for _, im in rendered_images if im is not None)
    rows = max(1, math.ceil(packed_count / cols))
    sheet = Image.new("RGBA", (cols * cell, rows * cell), (0, 0, 0, 0))

    offline_payload = []
    sprite_idx = 0
    for it, im in rendered_images:
        sx = -1
        sy = -1
        if im is not None:
            col = sprite_idx % cols
            row = sprite_idx // cols
            sheet.paste(im, (col * cell, row * cell))
            sx, sy = col, row
            sprite_idx += 1

        offline_payload.append({
            "id": it["id"],
            "name": it["name"],
            "enName": it["enName"],
            "maxStack": it["maxStack"],
            "sx": sx,
            "sy": sy,
        })

    # Fallback for any remaining items without direct model renders
    fallback_sources = {
        "minecraft:enchanted_golden_apple": "minecraft:golden_apple",
        "minecraft:tipped_arrow": "minecraft:arrow",
    }
    coordinates_by_id = {
        entry["id"]: (entry["sx"], entry["sy"])
        for entry in offline_payload
        if entry["sx"] >= 0 and entry["sy"] >= 0
    }
    fallback_count = 0
    for entry in offline_payload:
        if entry["sx"] >= 0:
            continue
        source_id = fallback_sources.get(entry["id"])
        if not source_id and entry["id"].startswith("minecraft:waxed_"):
            source_id = entry["id"].replace("minecraft:waxed_", "minecraft:", 1)
        if not source_id:
            continue
        coords = coordinates_by_id.get(source_id)
        if coords:
            entry["sx"], entry["sy"] = coords
            entry["iconFallback"] = source_id
            fallback_count += 1

    sprite_path = ASSETS_DIR / "mc-sprite.png"
    sheet.save(sprite_path, optimize=True)

    meta = {
        "version": VERSION,
        "cellSize": cell,
        "cols": cols,
        "rows": rows,
        "spritePath": "assets/mc-sprite.png",
        "matchedTextures": sprite_idx,
        "fallbackTextures": fallback_count,
        "totalItems": len(offline_payload),
        "modelRendered": True,
    }
    offline_js = (
        "// Auto-generated: Model-Rendered Offline Sprite-Sheet Minecraft Items\n"
        f"window.MC_SPRITE_META = {json.dumps(meta, ensure_ascii=False)};\n"
        f"window.MC_ITEMS_OFFLINE = {json.dumps(offline_payload, ensure_ascii=False)};\n"
    )
    (JS_DIR / "mc-items-offline.js").write_text(offline_js, encoding="utf-8")

    missing = [e["id"] for e in offline_payload if e["sx"] < 0]
    print(
        f"Done! total={len(items)}, model_rendered={sprite_idx}, fallbacks={fallback_count}, "
        f"missing={len(missing)}, sprite_size={sprite_path.stat().st_size // 1024}KB"
    )
    if missing:
        print("Missing items:", missing[:20])


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--jar", type=str, default=None, help="로컬 마인크래프트 .jar 경로")
    args = parser.parse_args()

    loader = JarAssetLoader(Path(args.jar)) if args.jar else OnlineAssetLoader(VERSION)
    items = load_items_metadata(loader)
    build_outputs(items, loader)


if __name__ == "__main__":
    main()
