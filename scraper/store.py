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

    def upsert_sets(self, rows: list[dict]) -> None:
        self._upsert("sets", rows)

    def upsert_cards(self, rows: list[dict]) -> None:
        self._upsert("cards", rows)

    def _upsert(self, table: str, rows: list[dict]) -> None:
        for i in range(0, len(rows), BATCH_SIZE):
            self._db.table(table).upsert(rows[i : i + BATCH_SIZE]).execute()
