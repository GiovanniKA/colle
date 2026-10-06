import httpx
import pytest
import respx

from ptcg import BASE_URL, PtcgClient, PtcgError


def client():
    return PtcgClient(retry_base_delay=0)


@respx.mock
async def test_set_cards_follow_pages(monkeypatch):
    monkeypatch.setattr("ptcg.PAGE_SIZE", 2)
    route = respx.get(f"{BASE_URL}/cards").mock(side_effect=[
        httpx.Response(200, json={"data": [{"id": "a"}, {"id": "b"}], "totalCount": 3}),
        httpx.Response(200, json={"data": [{"id": "c"}], "totalCount": 3}),
    ])
    async with client() as c:
        cards = await c.get_set_cards("swshp")
    assert [x["id"] for x in cards] == ["a", "b", "c"]
    assert route.calls[0].request.url.params["q"] == "set.id:swshp"
    assert route.calls[1].request.url.params["page"] == "2"


@respx.mock
async def test_retries_flaky_errors():
    route = respx.get(f"{BASE_URL}/sets").mock(side_effect=[
        httpx.Response(502), httpx.Response(500),
        httpx.Response(200, json={"data": [{"id": "sm35", "name": "Shining Legends"}], "totalCount": 1}),
    ])
    async with client() as c:
        assert await c.list_sets() == [{"id": "sm35", "name": "Shining Legends"}]
    assert route.call_count == 3


@respx.mock
async def test_gives_up_after_five():
    route = respx.get(f"{BASE_URL}/sets").respond(502)
    async with client() as c:
        with pytest.raises(PtcgError):
            await c.list_sets()
    assert route.call_count == 5


@respx.mock
async def test_sends_api_key_when_given():
    route = respx.get(f"{BASE_URL}/sets").respond(json={"data": [], "totalCount": 0})
    async with PtcgClient(api_key="k", retry_base_delay=0) as c:
        await c.list_sets()
    assert route.calls[0].request.headers["X-Api-Key"] == "k"


@respx.mock
async def test_stops_on_a_short_page_without_total():
    route = respx.get(f"{BASE_URL}/cards").respond(json={"data": [{"id": "a"}]})
    async with client() as c:
        assert [x["id"] for x in await c.get_set_cards("x")] == ["a"]
    assert route.call_count == 1


@respx.mock
async def test_bad_request_is_not_retried():
    route = respx.get(f"{BASE_URL}/sets").respond(400)
    async with client() as c:
        with pytest.raises(PtcgError):
            await c.list_sets()
    assert route.call_count == 1
