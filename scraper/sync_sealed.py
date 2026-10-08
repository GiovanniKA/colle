"""Sealed products (booster boxes, ETBs, tins...) of the Mega Evolution and Scarlet & Violet eras,
plus Trainer's Toolkits and League Battle Decks, from TCGplayer's catalog (tcgcsv.com), with the
TCGplayer market price converted to reais (PTAX). Usage: python sync_sealed.py
"""

import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

import httpx

TCGCSV = "https://tcgcsv.com/tcgplayer/3"
HEADERS = {"User-Agent": "minhas-cartinhas/1.0 (uso pessoal)"}  # no agent: 401
ERA = re.compile(r"^(ME|SV)\d*[:.]|^(ME|SV): ")  # "SV05: Temporal Forces", "ME: Ascended Heroes"
MISC_GROUP = 2374  # Miscellaneous Cards & Products: Trainer's Toolkits and League Battle Decks live here
MISC = re.compile(r"toolkit|league battle deck", re.I)

# First match wins. None = left out (whole cases, displays, digital codes, single packs).
KINDS = [
    (r"code card|\bcase\b|display", None),
    (r"booster pack|sleeved booster|art bundle", None),
    (r"pok[eé]mon center elite trainer box", "ETB Pokémon Center"),
    (r"elite trainer box", "ETB"),
    (r"booster box", "Booster Box"),
    (r"booster bundle", "Booster Bundle"),
    (r"blister|checklane", "Blister"),
    (r"\btin\b", "Lata"),
    (r"build (&|and) battle", "Build & Battle"),
    (r"toolkit", "Trainer's Toolkit"),
    (r"deck", "Deck"),
    (r"collection|\bbox\b|premium|bundle", "Caixa especial"),
]


def sealed_kind(name: str) -> str | None:
    for pattern, kind in KINDS:
        if re.search(pattern, name, re.I):
            return kind
    return None


def product_row(product: dict, group: dict, usd: dict[int, float], rate: float, fx_date: str) -> dict | None:
    """Our row for a sealed product, or None for cards (they have a number) and left-out types."""
    if any(e["name"] == "Number" for e in product.get("extendedData", [])):
        return None
    kind = sealed_kind(product["name"])
    if kind is None:
        return None
    price = usd.get(product["productId"])
    image = product.get("imageUrl") or None
    return {
        "id": product["productId"], "name": product["name"], "kind": kind,
        "group_id": group["groupId"], "set_name": group["name"],
        # The Miscellaneous group's date is its last update, not a release: those products have none.
        "released_on": None if group["groupId"] == MISC_GROUP else group["publishedOn"][:10],
        "image_url": image.replace("_200w", "_400w") if image else None, "url": product.get("url"),
        "price_usd": price, "price_cents": round(price * rate * 100) if price else None,
        "fx_rate": rate if price else None, "fx_date": fx_date if price else None,
    }


def cut_white(image: bytes, trim: bool = True, max_side: int = 700) -> bytes:
    """Product photo on white -> PNG with the white around it transparent, trimmed to the product.

    - Background: almost pure white connected to the border (TCGplayer's backdrop is pure white;
      white cardboard and box faces are a shade darker, so they stay).
    - Product: solid shapes, so background pixels lying between product pixels on both their row
      and their column go back to the product (white parts that touch the photo's edge).
    - Hang holes: big, flat, pure-white areas enclosed in the top quarter (blisters) go too.
    - Edges: the light fringe left by the photo's anti-aliasing fades out instead of a white line.
    """
    import io

    import numpy as np
    from PIL import Image, ImageDraw

    img = Image.open(io.BytesIO(image)).convert("RGB")
    img.thumbnail((max_side, max_side), Image.LANCZOS)
    rgb = np.asarray(img).astype(np.float32)
    h, w = rgb.shape[:2]
    whiteness = rgb.min(axis=2)

    # 255 = near white, 0 = product. Flood from the border marks the background as 128.
    mask = Image.fromarray(np.where(whiteness > 248, 255, 0).astype(np.uint8)).copy()  # copy: writable
    step = max(1, min(w, h) // 40)
    for x, y in [(x, y) for x in range(0, w, step) for y in (0, h - 1)] + [(x, y) for y in range(0, h, step) for x in (0, w - 1)]:
        if mask.getpixel((x, y)) == 255:
            ImageDraw.floodfill(mask, (x, y), 128)
    m = np.asarray(mask).copy()
    background = m == 128
    product = ~background
    rows = (np.cumsum(product, 1) > 0) & (np.cumsum(product[:, ::-1], 1)[:, ::-1] > 0)
    cols = (np.cumsum(product, 0) > 0) & (np.cumsum(product[::-1], 0)[::-1] > 0)
    inside = background & rows & cols
    background &= ~inside
    m[inside] = 0

    # Enclosed white in the top quarter: a hang hole when big enough and flat pure white.
    top = int(h * 0.25)
    for y in range(0, top, 3):
        for x in range(0, w, 3):
            if m[y, x] != 255:
                continue
            region = Image.fromarray(m).copy()
            ImageDraw.floodfill(region, (x, y), 64)
            area = np.asarray(region) == 64
            size = int(area.sum())
            if 0.003 * h * w <= size <= 0.05 * h * w and whiteness[area].mean() >= 247:
                background |= area
            m[area] = 1  # seen

    alpha = np.where(background, 0.0, 255.0)
    # Fringe: product pixels within 2 px of the background fade by how white they are.
    near_bg = np.zeros_like(background)
    for dy in range(-2, 3):
        for dx in range(-2, 3):
            near_bg |= np.roll(np.roll(background, dy, 0), dx, 1)
    ring = near_bg & ~background
    alpha[ring] = np.clip((255.0 - whiteness[ring]) * 255.0 / 110.0, 0, 255)
    a = alpha[..., None] / 255.0
    # Take the white out of the faded colors (so they don't glow on a dark screen).
    rgb = np.where(a > 0, np.clip((rgb - 255.0 * (1 - a)) / np.maximum(a, 1e-3), 0, 255), 0)
    out_img = Image.fromarray(np.dstack([rgb, alpha]).astype(np.uint8), "RGBA")
    if trim and (box := out_img.getchannel("A").getbbox()):
        out_img = out_img.crop(box)
    out = io.BytesIO()
    out_img.save(out, "PNG", optimize=True)
    return out.getvalue()


def fetch(path: str) -> list[dict]:
    response = httpx.get(f"{TCGCSV}/{path}", headers=HEADERS, timeout=60)
    response.raise_for_status()
    return response.json()["results"]


def collect(rate: float, fx_date: str) -> list[dict]:
    groups = [g for g in fetch("groups") if ERA.search(g["name"]) or g["groupId"] == MISC_GROUP]
    rows = []
    for group in groups:
        products = fetch(f"{group['groupId']}/products")
        if group["groupId"] == MISC_GROUP:
            products = [p for p in products if MISC.search(p["name"])]
        # Market price of the sealed (non-foil) listing; a product may list several subtypes.
        usd = {p["productId"]: p["marketPrice"] for p in fetch(f"{group['groupId']}/prices") if p.get("marketPrice")}
        rows += [r for p in products if (r := product_row(p, group, usd, rate, fx_date))]
    return rows


def cut_photos(db, rows: list[dict]) -> None:
    """Photos without the white background, made once per product and kept in Storage ("sealed")."""
    bucket = db.storage.from_("sealed")
    # "--refazer-fotos" cuts every photo again (after the cut itself improves).
    done = set() if "--refazer-fotos" in sys.argv else {f["name"] for f in bucket.list("", {"limit": 10000})}
    made = failed = 0
    for row in rows:
        name = f"{row['id']}.png"
        if row["image_url"] and name not in done:
            try:
                photo = httpx.get(row["image_url"].replace("_400w", "_in_1000x1000"), headers=HEADERS, timeout=60)
                photo.raise_for_status()
                bucket.upload(name, cut_white(photo.content), {"content-type": "image/png", "upsert": "true"})
                done.add(name)
                made += 1
            except Exception:  # the TCGplayer photo stays
                failed += 1
        if name in done:
            row["image_url"] = bucket.get_public_url(name).rstrip("?")
    print(f"Fotos recortadas: {made} novas, {failed} falharam, {len(done)} no total.")


def main() -> int:
    from dotenv import load_dotenv
    from supabase import create_client

    from ptax import latest_usd_rate

    load_dotenv(Path(__file__).resolve().parent.parent / ".env")
    rate, rate_date = latest_usd_rate()
    rows = collect(rate, rate_date.isoformat())
    now = datetime.now(timezone.utc).isoformat()
    db = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_ROLE_KEY"])
    try:
        cut_photos(db, rows)
    except Exception as error:  # photos are extra: the week's prices still go in, with TCGplayer's photos
        print(f"Fotos recortadas: erro {error}")
    for i in range(0, len(rows), 500):
        db.table("products").upsert([{**r, "updated_at": now} for r in rows[i:i + 500]]).execute()
    print(f"Lacrados: {len(rows)} produtos ({sum(1 for r in rows if r['price_cents'])} com preço). PTAX {rate} ({rate_date}).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
