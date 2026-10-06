"""Official USD -> BRL rate (PTAX, Banco Central do Brasil). Free, no key."""

from datetime import date, timedelta

import httpx

URL = (
    "https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/"
    "CotacaoDolarPeriodo(dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)"
)


def latest_usd_rate(today: date | None = None, http: httpx.Client | None = None) -> tuple[float, date]:
    """Selling rate of the latest business day in the last week (weekends, holidays), and its date."""
    today = today or date.today()
    start = today - timedelta(days=7)
    params = {
        "@dataInicial": f"'{start:%m-%d-%Y}'",
        "@dataFinalCotacao": f"'{today:%m-%d-%Y}'",
        "$format": "json",
    }
    client = http or httpx.Client(timeout=30)
    try:
        values = client.get(URL, params=params).raise_for_status().json()["value"]
    finally:
        if http is None:
            client.close()
    if not values:
        raise RuntimeError("PTAX sem cotação na última semana")
    # At most a week of rows: pick the newest here (the API now refuses "$orderby" sent with "+").
    last = max(values, key=lambda v: v["dataHoraCotacao"])
    return float(last["cotacaoVenda"]), date.fromisoformat(last["dataHoraCotacao"][:10])
