"""Fill fallback images from pokemontcg.io for cards that TCGdex has no image for.

Only cards without any image are looked up, so after the first run it costs a handful of
requests per week. Usage: python fallback_images.py
"""

import asyncio
import os
import re
import sys
from collections import Counter
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path

from catalog import normalize_name

# TCGdex set id -> pokemontcg.io set id, where neither the name nor the id match. Other sets
# are found by name ("151" -> sv3pt5) or by the same id (sm6, svp...). Sets missing from
# pokemontcg.io (most trainer kits, MEP promos, My First Battle...) stay without a match.
PTCG_SET_IDS = {
    "swsh4.5sv": "swsh45sv",
    "sm3.5": "sm35",
    "sm7.5": "sm75",
    "swsh12.5gg": "swsh12pt5gg",
    "hgssp": "hsp",
    "bog": "bp",
    "exu": "ex10",
    "cel25cc": "cel25c",
    "30th-c": "me55c",
    "tk-ex-latia": "tk1a",
    "tk-ex-latio": "tk1b",
    "tk-ex-p": "tk2a",
    "tk-ex-m": "tk2b",
    "2011bw": "mcd11",
    "2012bw": "mcd12",
    "2014xy": "mcd14",
    "2015xy": "mcd15",
    "2016xy": "mcd16",
    "2017sm": "mcd17",
    "2018sm": "mcd18",
    "2019sm": "mcd19",
    "2021swsh": "mcd21",
    "2022swsh": "mcd22",
}

# Classic-collection reprints keep their original numbers on pokemontcg.io (Charizard 4)
# but are numbered 001-025 on TCGdex, so they are matched by name instead.
MATCH_BY_NAME = {"cel25cc", "30th-c"}


def number_match_key(number: str) -> str:
    """'SV001' -> 'SV1', 'BW004' -> 'BW4', '085' -> '85', 'GG01' -> 'GG1'."""
    return re.sub(r"\d+", lambda m: str(int(m.group())), number.strip().upper())


def ptcg_set_for(set_id: str, set_name: str, ptcg_sets: list[dict]) -> str | None:
    """pokemontcg.io set for one of our sets: exceptions table, then same name, then same id."""
    ids = {s["id"] for s in ptcg_sets}
    if PTCG_SET_IDS.get(set_id) in ids:
        return PTCG_SET_IDS[set_id]
    same_name = [s["id"] for s in ptcg_sets if normalize_name(s["name"]) == normalize_name(set_name)]
    if len(same_name) == 1:
        return same_name[0]
    return set_id if set_id in ids else None


def match_cards(cards: list[dict], ptcg_cards: list[dict], by_name: bool = False) -> dict[str, dict]:
    """Our card id -> its pokemontcg.io card. Only unambiguous matches: a number (or name) that
    appears exactly once on pokemontcg.io, and whose name starts with the same word as ours.
    Cards like Aquapolis 50a/50b find no '50a' there and stay unmatched rather than getting
    another card's image or price."""
    def our_key(card: dict) -> str:
        return normalize_name(card["name"]) if by_name else number_match_key(card["local_id"])

    def their_key(card: dict) -> str:
        return normalize_name(card["name"]) if by_name else number_match_key(card["number"])

    theirs: dict[str, list[dict]] = {}
    for p in ptcg_cards:
        theirs.setdefault(their_key(p), []).append(p)
    our_counts = Counter(our_key(c) for c in cards)

    matches = {}
    for card in cards:
        k = our_key(card)
        found = theirs.get(k, [])
        if len(found) == 1 and our_counts[k] == 1 and _same_first_word(card["name"], found[0]["name"]):
            matches[card["id"]] = found[0]
    return matches


def match_images(cards: list[dict], ptcg_cards: list[dict], by_name: bool = False) -> dict[str, dict]:
    """Our card id -> {'small', 'large'} (see match_cards for the matching rules)."""
    images = {}
    for card_id, theirs in match_cards(cards, ptcg_cards, by_name).items():
        pics = theirs.get("images") or {}
        if pics.get("small") and pics.get("large"):
            images[card_id] = {"small": pics["small"], "large": pics["large"]}
    return images


def _same_first_word(a: str, b: str) -> bool:
    """Guards against a wrong set mapping: 'Pikachu & Zekrom-GX' ~ 'Pikachu & Zekrom GX'."""
    words_a, words_b = normalize_name(a).split(), normalize_name(b).split()
    return bool(words_a) and bool(words_b) and words_a[0] == words_b[0]


# Sets pokemontcg.io doesn't have (or not these cards), on TCGplayer's catalog via tcgcsv.com.
TCGCSV_GROUPS = {"mfb": 23330, "tk-xy-b": 1533, "tk-xy-w": 1533, "sve": 24382, "mee": 24461, "xya": 1938, "miscp": 2374}


def _tcg_name(name: str) -> str:
    """'Basic Grass Energy - 001' -> 'grass energy'; 'Jolteon EX - 28a/83' -> 'jolteon ex'."""
    name = re.sub(r"^basic\s+", "", re.sub(r"\s+-\s+.*$", "", name), flags=re.I)
    return normalize_name(name.replace("-", " "))


def match_tcgcsv(cards: list[dict], products: list[dict]) -> dict[str, dict]:
    """Our card id -> {'small', 'large'}: same number and first word (exact name breaks ties), or,
    for products without a number, the exact name. Any doubt leaves the card without a picture."""
    def number(p):
        n = next((e["value"] for e in p.get("extendedData", []) if e["name"] == "Number"), None)
        return number_match_key(n.split("/")[0]) if n else None

    images = {}
    for card in cards:
        name, key = _tcg_name(card["name"]), number_match_key(card["local_id"])
        if not name:
            continue  # no name to compare: never guess
        found = [p for p in products if number(p) == key and _tcg_name(p["name"]).split()[:1] == name.split()[:1]]
        if len(found) > 1:
            found = [p for p in found if _tcg_name(p["name"]) == name]
        if not found:
            found = [p for p in products if number(p) is None and _tcg_name(p["name"]) == name]
        if len(found) == 1 and found[0].get("imageUrl"):
            small = found[0]["imageUrl"]
            images[card["id"]] = {"small": small, "large": small.replace("_200w", "_400w")}
    return images


def tcgcsv_products(group_id: int) -> list[dict]:
    import httpx

    response = httpx.get(f"https://tcgcsv.com/tcgplayer/3/{group_id}/products", timeout=60,
                         headers={"User-Agent": "minhas-cartinhas/1.0 (uso pessoal)"})  # no agent: 401
    response.raise_for_status()
    return response.json()["results"]


@dataclass
class FallbackSummary:
    found: int = 0
    not_found: int = 0
    sets_not_on_ptcg: list[str] = field(default_factory=list)
    failed_sets: list[str] = field(default_factory=list)


async def fill(client, store) -> FallbackSummary:
    summary = FallbackSummary()
    missing = store.cards_without_any_image()
    if not missing:
        return summary
    by_set: dict[str, list[dict]] = {}
    for card in missing:
        by_set.setdefault(card["set_id"], []).append(card)

    now = datetime.now(timezone.utc).isoformat()
    ptcg_sets = await client.list_sets()
    set_names = store.set_names()
    for set_id, cards in sorted(by_set.items()):
        ptcg_id = ptcg_set_for(set_id, set_names.get(set_id, ""), ptcg_sets)
        images = {}
        failed = False
        try:
            if ptcg_id:
                images = match_images(cards, await client.get_set_cards(ptcg_id), by_name=set_id in MATCH_BY_NAME)
        except Exception:
            failed = True
        left = [c for c in cards if c["id"] not in images]
        if left and set_id in TCGCSV_GROUPS:
            try:  # its own try: a TCGCSV failure keeps what pokemontcg.io found
                images |= match_tcgcsv(left, tcgcsv_products(TCGCSV_GROUPS[set_id]))
            except Exception:
                failed = True
        if failed:
            summary.failed_sets.append(set_id)
        if ptcg_id is None and set_id not in TCGCSV_GROUPS:
            summary.sets_not_on_ptcg.append(set_id)
        rows = [
            {**card, "fallback_image_small": images[card["id"]]["small"],
             "fallback_image_large": images[card["id"]]["large"], "updated_at": now}
            for card in cards if card["id"] in images
        ]
        if rows:
            store.upsert_cards(rows)
        summary.found += len(rows)
        summary.not_found += len(cards) - len(rows)
        print(f"  {set_id} -> {ptcg_id or 'tcgcsv'}: {len(rows)} de {len(cards)}", flush=True)
    return summary


def main() -> int:
    from dotenv import load_dotenv

    from ptcg import PtcgClient
    from store import SupabaseStore

    load_dotenv(Path(__file__).resolve().parent.parent / ".env")
    url = os.environ.get("SUPABASE_URL")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
    if not url or not key:
        print("Faltam SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.")
        return 1

    async def run():
        async with PtcgClient(api_key=os.environ.get("POKEMONTCG_API_KEY")) as client:
            return await fill(client, SupabaseStore(url, key))

    try:
        summary = asyncio.run(run())
    except Exception as error:
        print(f"Imagens de reserva: erro {error}")
        if os.environ.get("GITHUB_ACTIONS"):
            print("::warning title=Imagens de reserva::Não deu para buscar as imagens de reserva nesta semana.")
        return 0  # nice to have: never turns the weekly run red

    print(f"\nImagens de reserva encontradas: {summary.found}")
    print(f"Cartas ainda sem imagem: {summary.not_found}")
    if summary.sets_not_on_ptcg:
        print(f"Coleções que a pokemontcg.io não tem: {', '.join(summary.sets_not_on_ptcg)}")
    if summary.failed_sets:
        print(f"Coleções que falharam (tenta de novo na semana que vem): {', '.join(summary.failed_sets)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
