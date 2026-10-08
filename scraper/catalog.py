"""Convert TCGdex JSON into rows for our `sets` and `cards` tables."""

import re
import unicodedata
from urllib.parse import unquote

POCKET_SERIES_ID = "tcgp"


def normalize_name(name: str) -> str:
    """Lowercase, no accents, no ' or ., '-' and ':' as spaces ("Mr. Mime" -> "mr mime").

    Must match web/src/search/normalize.ts. If this rule changes, rewrite the
    stored cards.name_search values (python sync_catalog.py --full).
    """
    decomposed = unicodedata.normalize("NFKD", name)
    text = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    text = re.sub(r"['’‘.]", "", text)
    text = re.sub(r"[-:]", " ", text)
    return " ".join(text.lower().split())


def number_key(local_id: str) -> str:
    """'004' -> '4', 'tg01' -> 'TG01'. Lets 'charizard 4' match card 004."""
    key = local_id.strip().upper()
    if key.isdigit():
        return key.lstrip("0") or "0"
    return key


def number_sort(local_id: str) -> int | None:
    match = re.search(r"\d+", local_id)
    return int(match.group()) if match else None


def is_pocket_series(series_id: str) -> bool:
    return series_id == POCKET_SERIES_ID


def set_to_row(set_json: dict) -> dict:
    serie = set_json.get("serie") or {}
    counts = set_json.get("cardCount") or {}
    return {
        "id": set_json["id"],
        "name": set_json["name"],
        "series_id": serie.get("id"),
        "series_name": serie.get("name"),
        "release_date": set_json.get("releaseDate"),
        "card_count_official": counts.get("official"),
        "card_count_total": counts.get("total"),
        "logo_url": set_json.get("logo"),
        "symbol_url": set_json.get("symbol"),
    }


# TCGdex gives some cards (Black & White era, XY promos) no Foil/Reverse; fixed by hand when an owner's card needs it
# (checked on TCGplayer's printings). Applied on every copy, so the weekly sync keeps them.
VARIANT_FIXES = {
    "bw1-71": {"normal": False, "holo": True, "reverse": True},  # Zoroark, Rare Holo
    "bw4-27": {"normal": False, "holo": True, "reverse": True},  # Articuno, Rare Holo
    "bw4-41": {"normal": False, "holo": True, "reverse": True},  # Zapdos, Rare Holo
    "bw8-34": {"normal": False, "holo": True, "reverse": True},  # Manaphy, Rare Holo
    "xyp-XY124": {"normal": False, "holo": True},  # Pikachu-EX full art promo (Liga sells it as Foil)
}


def card_to_row(card_json: dict) -> dict:
    variants = {**(card_json.get("variants") or {}), **VARIANT_FIXES.get(card_json["id"], {})}
    local_id = unquote(card_json["localId"])
    return {
        "id": card_json["id"],
        "set_id": card_json["set"]["id"],
        "local_id": local_id,
        "number_key": number_key(local_id),
        "number_sort": number_sort(local_id),
        "name": card_json["name"],
        "name_search": normalize_name(card_json["name"]),
        "category": card_json.get("category"),
        "rarity": None if card_json.get("rarity") in (None, "None") else card_json["rarity"],
        "image_url": card_json.get("image"),
        "has_normal": bool(variants.get("normal")),
        "has_holo": bool(variants.get("holo")),
        "has_reverse": bool(variants.get("reverse")),
        "has_first_edition": bool(variants.get("firstEdition")),
        "has_w_promo": bool(variants.get("wPromo")),
    }
