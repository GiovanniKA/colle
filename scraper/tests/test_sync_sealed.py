from sync_sealed import product_row, sealed_kind


def test_sealed_kind_keeps_the_agreed_types():
    assert sealed_kind("Mega Evolution Elite Trainer Box [Mega Gardevoir]") == "ETB"
    assert sealed_kind("Mega Evolution Pokemon Center Elite Trainer Box (Exclusive) [Mega Lucario]") == "ETB Pokémon Center"
    assert sealed_kind("Mega Evolution Enhanced Booster Box") == "Booster box"
    assert sealed_kind("Mega Evolution Booster Bundle") == "Booster bundle"
    assert sealed_kind("Mega Evolution 3 Pack Blister [Golduck]") == "Blister"
    assert sealed_kind("Mega Evolution Premium Checklane Blister [Tyranitar]") == "Blister"
    assert sealed_kind("Mega Heroes Mini Tin [Mega Latias]") == "Lata"
    assert sealed_kind("Mega Evolution Build & Battle Box") == "Build & Battle"
    assert sealed_kind("Pokemon TCG: Trainer's Toolkit (2024)") == "Trainer's Toolkit"
    assert sealed_kind("League Battle Deck [Zacian V]") == "Deck"
    assert sealed_kind("Mega Lucario ex Premium Collection") == "Coleção especial"
    for left_out in ("Mega Evolution Booster Box Case", "Mega Heroes Mini Tin Display", "Code Card - Mega Evolution Booster Pack",
                     "Mega Evolution Booster Pack", "Mega Evolution Sleeved Booster Pack Art Bundle [Set of 4]"):
        assert sealed_kind(left_out) is None, left_out


def test_product_row_converts_the_market_price():
    group = {"groupId": 24380, "name": "ME01: Mega Evolution", "publishedOn": "2025-09-26T00:00:00"}
    product = {"productId": 644298, "name": "Mega Evolution Booster Box", "extendedData": [{"name": "UPC", "value": "1"}],
               "imageUrl": "https://cdn/644298_200w.jpg", "url": "https://tcgplayer.com/p/644298"}
    row = product_row(product, group, {644298: 250.0}, 5.0, "2026-10-06")
    assert row["id"] == 644298 and row["kind"] == "Booster box" and row["set_name"] == "ME01: Mega Evolution"
    assert row["released_on"] == "2025-09-26" and row["image_url"].endswith("_400w.jpg")
    assert (row["price_usd"], row["price_cents"], row["fx_date"]) == (250.0, 125000, "2026-10-06")
    assert product_row({**product, "extendedData": [{"name": "Number", "value": "1/2"}]}, group, {}, 5.0, "x") is None


def test_cut_white_removes_the_background_around_the_product_only():
    import io

    from PIL import Image

    from sync_sealed import cut_white

    img = Image.new("RGB", (40, 40), "white")
    img.paste((200, 30, 30), (10, 10, 30, 30))  # the box
    img.paste((255, 255, 255), (18, 18, 22, 22))  # white printed on the box: must stay
    out = Image.open(io.BytesIO(cut_white(_png(img))))
    assert out.mode == "RGBA" and out.size == (20, 20)  # trimmed to the product
    assert out.getpixel((0, 0))[3] == 255 and out.getpixel((10, 10)) == (255, 255, 255, 255)
    framed = Image.new("RGB", (40, 40), "white")
    framed.paste((200, 30, 30), (10, 10, 30, 30))
    corner = Image.open(io.BytesIO(cut_white(_png(framed), trim=False))).getpixel((0, 0))
    assert corner[3] == 0


def _png(img):
    import io

    buf = io.BytesIO()
    img.save(buf, "PNG")
    return buf.getvalue()
