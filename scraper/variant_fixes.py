"""Versions the TCGdex catalog lacks and TCGplayer sells (Reverse of almost all of Sun & Moon, Foil of
the EX/GX full arts...), from the TCGplayer price keys on pokemontcg.io. Only adds versions, never
removes one: they go to `card_variant_fixes`, and a rule in the database (migration 0026) adds them
to the card on every write, so the weekly catalog copy doesn't undo them. Usage:
python variant_fixes.py
"""

import asyncio
import os
import sys
from pathlib import Path

from converted_prices import TCGPLAYER_VARIANTS
from fallback_images import MATCH_BY_NAME, match_cards, ptcg_set_for


def missing_variants(ours: set[str], ptcg_card: dict) -> set[str]:
    """The versions TCGplayer has a price for that the catalog doesn't list."""
    keys = ((ptcg_card.get("tcgplayer") or {}).get("prices") or {}).keys()
    return {TCGPLAYER_VARIANTS[k] for k in keys if k in TCGPLAYER_VARIANTS} - ours


async def collect(client, store) -> list[dict]:
    by_set: dict[str, list[dict]] = {}
    for card in store.all_cards():
        by_set.setdefault(card["set_id"], []).append(card)
    ptcg_sets = await client.list_sets()
    names = store.set_names()
    rows = []
    for set_id, cards in sorted(by_set.items()):
        ptcg_id = ptcg_set_for(set_id, names.get(set_id, ""), ptcg_sets)
        if not ptcg_id:
            continue
        try:
            ptcg_cards = await client.get_set_cards(ptcg_id, "id,number,name,tcgplayer")
        except Exception:
            continue  # next week
        matches = match_cards(cards, ptcg_cards, by_name=set_id in MATCH_BY_NAME)
        for card in cards:
            if card["id"] in matches:
                rows += [{"card_id": card["id"], "variant": v} for v in sorted(missing_variants(set(card["variants"]), matches[card["id"]]))]
    return rows


def main() -> int:
    from datetime import datetime, timezone

    from dotenv import load_dotenv

    from ptcg import PtcgClient
    from store import SupabaseStore

    load_dotenv(Path(__file__).resolve().parent.parent / ".env")
    store = SupabaseStore(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_ROLE_KEY"])

    async def go():
        async with PtcgClient(api_key=os.environ.get("POKEMONTCG_API_KEY")) as client:
            return await collect(client, store)

    rows = asyncio.run(go())
    db = store._db
    now = datetime.now(timezone.utc).isoformat()
    for i in range(0, len(rows), 500):
        db.table("card_variant_fixes").upsert(rows[i:i + 500]).execute()
    ids = sorted({r["card_id"] for r in rows})
    for i in range(0, len(ids), 200):  # writing the card makes the rule add the versions
        db.table("cards").update({"updated_at": now}).in_("id", ids[i:i + 200]).execute()
    print(f"Versões acrescentadas pelo TCGplayer: {len(rows)} em {len(ids)} cartas.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
