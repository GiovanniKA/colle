"""Read and write the catalog tables in Supabase."""

from supabase import create_client

PAGE_SIZE = 1000
BATCH_SIZE = 500


class SupabaseStore:
    def __init__(self, url: str, key: str):
        self._db = create_client(url, key)

    def existing_cards(self) -> dict[str, bool]:
        """Card id -> whether it already has an image."""
        cards: dict[str, bool] = {}
        start = 0
        while True:
            page = (
                self._db.table("cards")
                .select("id,image_url")
                .order("id")
                .range(start, start + PAGE_SIZE - 1)
                .execute()
                .data
            )
            cards.update((row["id"], row["image_url"] is not None) for row in page)
            if len(page) < PAGE_SIZE:
                return cards
            start += PAGE_SIZE

    def cards_without_any_image(self) -> list[dict]:
        """Full rows of cards with neither a TCGdex image nor a fallback image yet."""
        rows: list[dict] = []
        start = 0
        while True:
            page = (
                self._db.table("cards")
                .select("*")
                .is_("image_url", "null")
                .is_("fallback_image_small", "null")
                .order("id")
                .range(start, start + PAGE_SIZE - 1)
                .execute()
                .data
            )
            rows.extend(page)
            if len(page) < PAGE_SIZE:
                return rows
            start += PAGE_SIZE

    def set_names(self) -> dict[str, str]:
        return {s["id"]: s["name"] for s in self._db.table("sets").select("id,name").execute().data}

    def collection_cards(self) -> list[dict]:
        """Cards in the owner's collection, each with the set of variants owned."""
        items = self._db.table("collection_items").select("card_id,variant").execute().data
        variants: dict[str, set[str]] = {}
        for item in items:
            variants.setdefault(item["card_id"], set()).add(item["variant"])
        if not variants:
            return []
        cards = (
            self._db.table("cards").select("id,set_id,local_id,name").in_("id", list(variants)).execute().data
        )
        return [{**card, "variants": variants[card["id"]]} for card in cards]

    def tracked_cards(self) -> list[dict]:
        """The popular cards the Liga collector follows, each with every variant the card has.

        Empty until migration 0007 creates tracked_cards.
        """
        try:
            ids = [r["card_id"] for r in self._db.table("tracked_cards").select("card_id").execute().data]
        except Exception:
            return []
        if not ids:
            return []
        fields = "id,set_id,local_id,name,has_normal,has_holo,has_reverse,has_first_edition"
        cards = self._db.table("cards").select(fields).in_("id", ids).execute().data
        flags = {"normal": "has_normal", "holo": "has_holo", "reverse": "has_reverse",
                 "first_edition": "has_first_edition"}
        return [
            {"id": c["id"], "set_id": c["set_id"], "local_id": c["local_id"], "name": c["name"],
             "variants": {variant for variant, flag in flags.items() if c[flag]}}
            for c in cards
        ]

    def all_cards(self) -> list[dict]:
        """Every catalog card, each with every variant it has (for the converted price of all)."""
        flags = {"normal": "has_normal", "holo": "has_holo", "reverse": "has_reverse",
                 "first_edition": "has_first_edition"}
        rows: list[dict] = []
        start = 0
        fields = "id,set_id,local_id,name," + ",".join(flags.values())
        while True:
            page = self._db.table("cards").select(fields).order("id").range(start, start + PAGE_SIZE - 1).execute().data
            rows += page
            if len(page) < PAGE_SIZE:
                break
            start += PAGE_SIZE
        return [
            {"id": c["id"], "set_id": c["set_id"], "local_id": c["local_id"], "name": c["name"],
             "variants": {variant for variant, flag in flags.items() if c[flag]}}
            for c in rows
        ]

    def latest_converted(self) -> dict[tuple[str, str], dict]:
        """(card, variant) -> latest converted quote (original_amount, collected_at)."""
        from postgrest.exceptions import APIError

        try:
            rows = self._db.rpc("converted_latest", {}).execute().data or []
        except APIError as error:  # before migration 0008: everything counts as new
            if error.code in ("PGRST202", "42883"):
                return {}
            raise  # anything else (time limit, network) would save the whole catalog again
        return {(r["card_id"], r["variant"]): r for r in rows}

    def insert_quotes(self, rows: list[dict]) -> None:
        for i in range(0, len(rows), BATCH_SIZE):
            self._db.table("price_quotes").insert(rows[i : i + BATCH_SIZE]).execute()

    def upsert_sets(self, rows: list[dict]) -> None:
        self._upsert("sets", rows)

    def upsert_cards(self, rows: list[dict]) -> None:
        self._upsert("cards", rows)

    def _upsert(self, table: str, rows: list[dict]) -> None:
        for i in range(0, len(rows), BATCH_SIZE):
            self._db.table(table).upsert(rows[i : i + BATCH_SIZE]).execute()
