"""Small pokemontcg.io API client (used only for fallback images). The API often answers
500/502, so each request is tried a few times with growing waits."""

import asyncio

import httpx

BASE_URL = "https://api.pokemontcg.io/v2"
MAX_ATTEMPTS = 5
PAGE_SIZE = 250


class PtcgError(Exception):
    def __init__(self, path: str):
        super().__init__(f"pokemontcg.io falhou em {path}")
        self.path = path


class PtcgClient:
    def __init__(self, api_key: str | None = None, retry_base_delay: float = 2.0):
        self._headers = {"X-Api-Key": api_key} if api_key else {}
        self._retry_base_delay = retry_base_delay
        self._http: httpx.AsyncClient | None = None

    async def __aenter__(self):
        self._http = httpx.AsyncClient(base_url=BASE_URL, headers=self._headers, timeout=45)
        return self

    async def __aexit__(self, *exc):
        await self._http.aclose()

    async def list_sets(self) -> list[dict]:
        """All sets as {id, name}."""
        return await self._get_all("/sets", {"select": "id,name"})

    async def get_set_cards(self, set_id: str, fields: str = "id,number,name,images") -> list[dict]:
        """Cards of a set with the given fields (default: {id, number, name, images})."""
        return await self._get_all("/cards", {"q": f"set.id:{set_id}", "select": fields})

    async def _get_all(self, path: str, params: dict) -> list[dict]:
        items: list[dict] = []
        page = 1
        while True:
            body = await self._get(path, {**params, "page": page, "pageSize": PAGE_SIZE})
            data = body["data"]
            items.extend(data)
            if len(data) < PAGE_SIZE or len(items) >= body.get("totalCount", float("inf")):
                return items
            page += 1

    async def _get(self, path: str, params: dict) -> dict:
        for attempt in range(MAX_ATTEMPTS):
            try:
                response = await self._http.get(path, params=params)
            except httpx.TransportError:
                response = None
            if response is not None and response.status_code == 200:
                return response.json()
            # Only "try again later" answers are retried; anything else won't get better.
            if response is not None and response.status_code != 429 and response.status_code < 500:
                break
            if attempt < MAX_ATTEMPTS - 1:
                await asyncio.sleep(self._retry_base_delay * 2**attempt)
        raise PtcgError(path)
