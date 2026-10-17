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


def plain_photo(image: bytes, max_side: int = 700) -> bytes:
    """TCGplayer's photo as it is (never cut out: white boxes and blisters lose their edges), only
    with the outer white margin trimmed, some air left around the product, and made smaller (JPEG).
    The app shows it on a light plate that the white backdrop blends into."""
    import io

    from PIL import Image, ImageChops

    img = Image.open(io.BytesIO(image)).convert("RGB")
    box = ImageChops.difference(img, Image.new("RGB", img.size, "white")).point(lambda v: 255 if v > 10 else 0).getbbox()
    if box:
        pad = round(max(box[2] - box[0], box[3] - box[1]) * 0.04)
        img = img.crop((max(box[0] - pad, 0), max(box[1] - pad, 0), min(box[2] + pad, img.width), min(box[3] + pad, img.height)))
    img.thumbnail((max_side, max_side), Image.LANCZOS)
    out = io.BytesIO()
    img.save(out, "JPEG", quality=86, optimize=True)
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


def store_photos(db, rows: list[dict]) -> None:
    """The products' photos, made once per product and kept in Storage ("sealed"): TCGplayer's own
    don't allow the lojinha's "Gerar imagem" (no CORS)."""
    bucket = db.storage.from_("sealed")
    # "--refazer-fotos" makes every photo again.
    done = set() if "--refazer-fotos" in sys.argv else {f["name"] for f in bucket.list("", {"limit": 10000})}
    made = failed = 0
    for row in rows:
        name = f"{row['id']}.jpg"
        if row["image_url"] and name not in done:
            try:
                photo = httpx.get(row["image_url"].replace("_400w", "_in_1000x1000"), headers=HEADERS, timeout=60)
                photo.raise_for_status()
                bucket.upload(name, plain_photo(photo.content), {"content-type": "image/jpeg", "upsert": "true"})
                done.add(name)
                made += 1
            except Exception:  # the TCGplayer photo stays
                failed += 1
        if name in done:
            row["image_url"] = bucket.get_public_url(name).rstrip("?")
    print(f"Fotos: {made} novas, {failed} falharam, {len(done)} no total.")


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
        store_photos(db, rows)
    except Exception as error:  # photos are extra: the week's prices still go in, with TCGplayer's photos
        print(f"Fotos: erro {error}")
    for i in range(0, len(rows), 500):
        db.table("products").upsert([{**r, "updated_at": now} for r in rows[i:i + 500]]).execute()
    print(f"Lacrados: {len(rows)} produtos ({sum(1 for r in rows if r['price_cents'])} com preço). PTAX {rate} ({rate_date}).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
