"""Read and write the catalog tables in Supabase."""

from supabase import create_client

PAGE_SIZE = 1000
BATCH_SIZE = 500


class SupabaseStore:
    def __init__(self, url: str, key: str):
        self._db = create_client(url, key)

    def existing_card_ids(self) -> set[str]:
        ids: set[str] = set()
        start = 0
        while True:
            page = (
                self._db.table("cards")
                .select("id")
                .order("id")
                .range(start, start + PAGE_SIZE - 1)
                .execute()
                .data
            )
            ids.update(row["id"] for row in page)
            if len(page) < PAGE_SIZE:
                return ids
            start += PAGE_SIZE

    def upsert_sets(self, rows: list[dict]) -> None:
        self._upsert("sets", rows)

    def upsert_cards(self, rows: list[dict]) -> None:
        self._upsert("cards", rows)

    def _upsert(self, table: str, rows: list[dict]) -> None:
        for i in range(0, len(rows), BATCH_SIZE):
            self._db.table(table).upsert(rows[i : i + BATCH_SIZE]).execute()
