"""Small TCGdex API client: at most N requests at once, 3 attempts per request."""

import asyncio
from urllib.parse import quote

import httpx

BASE_URL = "https://api.tcgdex.net/v2/en"
MAX_ATTEMPTS = 3


class TcgdexError(Exception):
    def __init__(self, path: str):
        super().__init__(f"TCGdex falhou em {path}")
        self.path = path


class TcgdexClient:
    def __init__(self, max_concurrency: int = 5, retry_base_delay: float = 1.0):
        self._semaphore = asyncio.Semaphore(max_concurrency)
        self._retry_base_delay = retry_base_delay
        self._http: httpx.AsyncClient | None = None

    async def __aenter__(self):
        self._http = httpx.AsyncClient(base_url=BASE_URL, timeout=30)
        return self

    async def __aexit__(self, *exc):
        await self._http.aclose()

    async def list_sets(self) -> list[dict]:
        return await self._get("/sets")

    async def get_set(self, set_id: str) -> dict:
        return await self._get(f"/sets/{quote(set_id, safe='')}")

    async def get_card(self, card_id: str) -> dict:
        return await self._get(f"/cards/{quote(card_id, safe='')}")

    async def get_series(self, series_id: str) -> dict:
        return await self._get(f"/series/{series_id}")

    async def _get(self, path: str):
        for attempt in range(MAX_ATTEMPTS):
            async with self._semaphore:
                try:
                    response = await self._http.get(path)
                except httpx.TransportError:
                    response = None
            if response is not None:
                if response.status_code == 404:
                    raise TcgdexError(path)
                if response.status_code < 400:
                    return response.json()
            if attempt < MAX_ATTEMPTS - 1:
                await asyncio.sleep(self._retry_base_delay * 2**attempt)
        raise TcgdexError(path)
