"""
Minecraft 전 종 아이템 데이터 & 스프라이트 시트 빌더
---------------------------------------------------------
두 가지 방식을 모두 생성하여 비교할 수 있도록 출력합니다:
1) 전자 (온라인 CDN 지연 로딩): js/mc-items-online.js
2) 후자 (완전 오프라인 스프라이트 시트): assets/mc-sprite.png + js/mc-items-offline.js

사용법:
  python scripts/build_mc_assets.py
  python scripts/build_mc_assets.py --jar "C:/path/to/1.21.4.jar"
"""

import argparse
import concurrent.futures
import io
import json
import math
import os
import urllib.request
import zipfile
from pathlib import Path
from PIL import Image

VERSION = "1.21.4"
ROOT = Path(__file__).resolve().parent.parent
ASSETS_DIR = ROOT / "assets"
JS_DIR = ROOT / "js"

MC_DATA_ITEMS_URL = f"https://raw.githubusercontent.com/PrismarineJS/minecraft-data/master/data/pc/{VERSION}/items.json"
MC_ASSETS_TEX_URL = f"https://raw.githubusercontent.com/PrismarineJS/minecraft-assets/master/data/{VERSION}/items_textures.json"
MC_ASSET_CLOUD_BASE = f"https://assets.mcasset.cloud/{VERSION}/assets/minecraft"


def fetch_bytes(url: str, timeout: int = 12) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": "WinterCraftTree-Builder/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def fetch_json(url: str):
    return json.loads(fetch_bytes(url).decode("utf-8"))


def normalize_tex_relpath(tex_value: str) -> str | None:
    if not tex_value:
        return None
    val = tex_value.replace("minecraft:", "")
    if not val.startswith("textures/"):
        val = f"textures/{val}"
    # Normalize legacy plural directory names to the paths used by Java assets.
    val = val.replace("textures/items/", "textures/item/")
    val = val.replace("textures/blocks/", "textures/block/")
    if not val.endswith(".png"):
        val = f"{val}.png"
    return val


def load_from_jar(jar_path: Path):
    with zipfile.ZipFile(jar_path, "r") as zf:
        ko_lang = json.loads(zf.read("assets/minecraft/lang/ko_kr.json").decode("utf-8"))
        en_lang = json.loads(zf.read("assets/minecraft/lang/en_us.json").decode("utf-8"))
        names = set(zf.namelist())

        items = []
        # lang 키 기반으로 모든 item/block 추출
        seen = set()
        for key, en_name in en_lang.items():
            if not (key.startswith("item.minecraft.") or key.startswith("block.minecraft.")):
                continue
            parts = key.split(".")
            if len(parts) != 3:
                continue
            item_name = parts[2]
            if item_name in seen:
                continue
            seen.add(item_name)

            tex_item = f"assets/minecraft/textures/item/{item_name}.png"
            tex_block = f"assets/minecraft/textures/block/{item_name}.png"
            tex_rel = None
            raw_png = None
            if tex_item in names:
                tex_rel = f"textures/item/{item_name}.png"
                raw_png = zf.read(tex_item)
            elif tex_block in names:
                tex_rel = f"textures/block/{item_name}.png"
                raw_png = zf.read(tex_block)

            items.append({
                "id": f"minecraft:{item_name}",
                "slug": item_name,
                "name": ko_lang.get(key, en_name),
                "enName": en_name,
                "maxStack": 64,
                "texRel": tex_rel,
                "rawPng": raw_png,
            })
        items.sort(key=lambda x: x["id"])
        return items


def load_from_online():
    print(f"Downloading metadata for Minecraft {VERSION}...")
    items_raw = fetch_json(MC_DATA_ITEMS_URL)
    ko_lang = fetch_json(f"{MC_ASSET_CLOUD_BASE}/lang/ko_kr.json")
    tex_list = fetch_json(MC_ASSETS_TEX_URL)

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
            "rawPng": None,
        })

    print(f"Loaded {len(items)} items metadata. Downloading 16x16 textures...")

    def download_one(item):
        candidates = [
            f"{MC_ASSET_CLOUD_BASE}/{item['texRel']}",
            f"{MC_ASSET_CLOUD_BASE}/textures/item/{item['slug']}.png",
            f"{MC_ASSET_CLOUD_BASE}/textures/block/{item['slug']}.png",
        ]
        # 중복 제거 유지
        seen_url = set()
        for url in candidates:
            if url in seen_url:
                continue
            seen_url.add(url)
            try:
                data = fetch_bytes(url, timeout=8)
                if data[:4] == b"\x89PNG":
                    item["cdnUrl"] = url
                    item["rawPng"] = data
                    return
            except Exception:
                continue
        item["cdnUrl"] = f"{MC_ASSET_CLOUD_BASE}/{item['texRel']}"

    with concurrent.futures.ThreadPoolExecutor(max_workers=24) as pool:
        list(pool.map(download_one, items))

    return items


def build_outputs(items):
    ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    JS_DIR.mkdir(parents=True, exist_ok=True)

    # 1) 전자 (온라인 CDN 지연 로딩 버전) JSON/JS 생성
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

    # 2) 후자 (완전 오프라인 스프라이트 시트 버전) PNG + JS 생성
    cell = 16
    cols = 40
    with_png = [it for it in items if it.get("rawPng")]
    rows = max(1, math.ceil(len(with_png) / cols))
    sheet = Image.new("RGBA", (cols * cell, rows * cell), (0, 0, 0, 0))

    offline_payload = []
    sprite_idx = 0
    for it in items:
        sx = -1
        sy = -1
        if it.get("rawPng"):
            try:
                im = Image.open(io.BytesIO(it["rawPng"])).convert("RGBA")
                # 애니메이션 스트립(예: 16x512)인 경우 첫 프레임(상단 16x16)만 사용
                if im.height > im.width and im.width >= 16:
                    im = im.crop((0, 0, im.width, im.width))
                if im.size != (cell, cell):
                    im = im.resize((cell, cell), Image.NEAREST)
                col = sprite_idx % cols
                row = sprite_idx // cols
                sheet.paste(im, (col * cell, row * cell))
                sx, sy = col, row
                sprite_idx += 1
            except Exception:
                sx, sy = -1, -1

        offline_payload.append({
            "id": it["id"],
            "name": it["name"],
            "enName": it["enName"],
            "maxStack": it["maxStack"],
            "sx": sx,
            "sy": sy,
        })

    # Some entries use composite models, animation frames, or variant textures
    # without a standalone icon. Reuse a close texture so every item remains
    # visible in the offline catalog.
    fallback_sources = {
        "minecraft:stripped_pale_oak_wood": "minecraft:stripped_pale_oak_log",
        "minecraft:pale_oak_wood": "minecraft:pale_oak_log",
        "minecraft:pale_oak_slab": "minecraft:oak_slab",
        "minecraft:pale_oak_fence": "minecraft:oak_fence",
        "minecraft:pale_oak_stairs": "minecraft:oak_stairs",
        "minecraft:pale_oak_button": "minecraft:oak_button",
        "minecraft:pale_oak_pressure_plate": "minecraft:oak_pressure_plate",
        "minecraft:pale_oak_fence_gate": "minecraft:oak_fence_gate",
        "minecraft:resin_brick_stairs": "minecraft:brick_stairs",
        "minecraft:resin_brick_slab": "minecraft:brick_slab",
        "minecraft:resin_brick_wall": "minecraft:brick_wall",
        "minecraft:enchanted_golden_apple": "minecraft:golden_apple",
        "minecraft:compass": "minecraft:filled_map",
        "minecraft:recovery_compass": "minecraft:filled_map",
        "minecraft:clock": "minecraft:filled_map",
        "minecraft:tipped_arrow": "minecraft:arrow",
        "minecraft:debug_stick": "minecraft:stick",
        "minecraft:crossbow": "minecraft:bow",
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
        if not source_id and entry["id"].endswith("_spawn_egg"):
            source_id = "minecraft:egg"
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
    }
    offline_js = (
        "// Auto-generated: Offline Sprite-Sheet Minecraft Items\n"
        f"window.MC_SPRITE_META = {json.dumps(meta, ensure_ascii=False)};\n"
        f"window.MC_ITEMS_OFFLINE = {json.dumps(offline_payload, ensure_ascii=False)};\n"
    )
    (JS_DIR / "mc-items-offline.js").write_text(offline_js, encoding="utf-8")

    print(
        f"Done! total={len(items)}, textures_packed={sprite_idx}, "
        f"sprite_size={sprite_path.stat().st_size // 1024}KB"
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--jar", type=str, default=None, help="로컬 마인크래프트 .jar 경로")
    args = parser.parse_args()

    if args.jar:
        items = load_from_jar(Path(args.jar))
    else:
        items = load_from_online()
    build_outputs(items)


if __name__ == "__main__":
    main()
