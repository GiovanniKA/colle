import asyncio

import httpx
import pytest
import respx

from tcgdex import BASE_URL, TcgdexClient, TcgdexError


def client(**kwargs):
    return TcgdexClient(retry_base_delay=0, **kwargs)


@respx.mock
async def test_get_card_returns_json():
    respx.get(f"{BASE_URL}/cards/sv03.5-199").respond(json={"id": "sv03.5-199"})
    async with client() as c:
        assert await c.get_card("sv03.5-199") == {"id": "sv03.5-199"}


@respx.mock
async def test_retries_then_succeeds():
    route = respx.get(f"{BASE_URL}/cards/x").mock(
        side_effect=[httpx.Response(500), httpx.Response(500), httpx.Response(200, json={"ok": 1})]
    )
    async with client() as c:
        assert await c.get_card("x") == {"ok": 1}
    assert route.call_count == 3


@respx.mock
async def test_gives_up_after_three():
    route = respx.get(f"{BASE_URL}/cards/x").respond(500)
    async with client() as c:
        with pytest.raises(TcgdexError):
            await c.get_card("x")
    assert route.call_count == 3


@respx.mock
async def test_network_error_is_retried():
    route = respx.get(f"{BASE_URL}/cards/x").mock(
        side_effect=[httpx.ConnectError("down"), httpx.Response(200, json={})]
    )
    async with client() as c:
        assert await c.get_card("x") == {}
    assert route.call_count == 2


@respx.mock
async def test_404_no_retry():
    route = respx.get(f"{BASE_URL}/cards/x").respond(404)
    async with client() as c:
        with pytest.raises(TcgdexError):
            await c.get_card("x")
    assert route.call_count == 1


@respx.mock
async def test_concurrency_never_exceeds_5():
    in_flight = 0
    peak = 0

    async def slow(request):
        nonlocal in_flight, peak
        in_flight += 1
        peak = max(peak, in_flight)
        await asyncio.sleep(0.01)
        in_flight -= 1
        return httpx.Response(200, json={})

    respx.get(url__startswith=f"{BASE_URL}/cards/").mock(side_effect=slow)
    async with client() as c:
        await asyncio.gather(*(c.get_card(str(i)) for i in range(20)))
    assert peak <= 5


@respx.mock
async def test_other_endpoints():
    respx.get(f"{BASE_URL}/sets").respond(json=[{"id": "sv03.5"}])
    respx.get(f"{BASE_URL}/sets/sv03.5").respond(json={"id": "sv03.5"})
    respx.get(f"{BASE_URL}/series/tcgp").respond(json={"id": "tcgp"})
    async with client() as c:
        assert await c.list_sets() == [{"id": "sv03.5"}]
        assert await c.get_set("sv03.5") == {"id": "sv03.5"}
        assert await c.get_series("tcgp") == {"id": "tcgp"}


@respx.mock
async def test_card_id_with_symbols_is_encoded():
    route = respx.get(f"{BASE_URL}/cards/exu-%253F").respond(json={"id": "exu-%3F"})
    async with client() as c:
        assert await c.get_card("exu-%3F") == {"id": "exu-%3F"}
    assert route.call_count == 1
