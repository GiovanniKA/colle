"""Cruza o ranking de nomes com os 5 logos: top 10 geral + top 8 por logo (50 nomes, sem repetir).

    python3 docs/marca/final.py      (da pasta do projeto, depois de nomes/banca.py e logo/logos.py)

Saída: docs/marca/final.md e docs/marca/final.html (os 5 logos com os nomes ao lado).
"""

import csv
from pathlib import Path

HERE = Path(__file__).parent
LOGOS = [('L1', 'Faísca', 'brilho'), ('L2', 'Prisma', 'holo'), ('L3', 'Em alta', 'valor'), ('L4', 'Selo', 'carta'), ('L5', 'Leque', 'coleção')]


def main():
    rows = [r for r in csv.DictReader(open(HERE / 'nomes' / 'rodada-3-ranking.csv')) if not r['veto']]
    top10 = rows[:10]
    used = {r['nome'] for r in top10}
    per_logo = {}
    for code, _, theme in LOGOS:
        picks = [r for r in rows if r['tema'] == theme and r['nome'] not in used][:8]
        used |= {r['nome'] for r in picks}
        per_logo[code] = picks
    best_logo = {theme: code for code, _, theme in LOGOS}

    md = ['# Entrega final: 5 logos e 50 nomes (rodada 3, 15/10/2026)', '',
          'Gerado por `final.py` a partir de `nomes/rodada-3-ranking.csv` (banca + público) e dos logos em `logo/`.', '',
          '## Top 10 geral', '| # | Nome | Pontos | Combina com | Ideia |', '|---|---|---|---|---|']
    for i, r in enumerate(top10, 1):
        md.append(f"| {i} | **{r['nome']}** | {r['pontos']} | {best_logo.get(r['tema'], '-')} | {r['ideia']} |")
    md += ['', '## Top 8 de cada logo (sem repetir o top 10)']
    for code, name, theme in LOGOS:
        md += ['', f'### {code} · {name} (nomes de {theme})', '| # | Nome | Pontos | Ideia |', '|---|---|---|---|']
        md += [f"| {i} | {r['nome']} | {r['pontos']} | {r['ideia']} |" for i, r in enumerate(per_logo[code], 1)]
    (HERE / 'final.md').write_text('\n'.join(md) + '\n')

    cards = ''
    for code, name, theme in LOGOS:
        svg = (HERE / 'logo' / f'{code}.svg').read_text().replace('width="1024" height="1024"', 'width="140" height="140"')
        stars = ''.join(f"<li><b>{r['nome']}</b> <span>top 10 · {r['ideia']}</span></li>" for r in top10 if best_logo.get(r['tema']) == code)
        names = ''.join(f"<li>{r['nome']} <span>{r['ideia']}</span></li>" for r in per_logo[code])
        cards += f'<section><div class="row">{svg}<div><h2>{code} · {name}</h2><ul>{stars}{names}</ul></div></div></section>'
    top = ''.join(f"<li><b>{r['nome']}</b> <span>{r['ideia']}</span></li>" for r in top10)
    html = f'''<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Nome e logo: finalistas</title><style>
body{{margin:0;background:#f2f2f7;color:#000;font:17px/1.35 -apple-system,BlinkMacSystemFont,system-ui,sans-serif}}main{{max-width:880px;margin:0 auto;padding:24px 16px 48px}}
h1{{font-size:34px;line-height:41px;margin:0 0 4px}}h2{{font-size:22px;margin:0 0 8px}}p{{color:#6c6c70}}section{{background:#fff;border-radius:16px;padding:16px;margin-top:16px}}
.row{{display:flex;gap:20px;align-items:flex-start;flex-wrap:wrap}}.row svg{{border-radius:22.5%;flex-shrink:0;box-shadow:0 1px 3px rgba(0,0,0,.2)}}ul{{margin:0;padding-left:18px}}li{{margin:2px 0}}li span{{color:#6c6c70;font-size:13px}}</style></head>
<body><main><h1>Nome e logo: finalistas</h1><p>Top 10 geral e, em cada logo, os nomes que combinam com ele (os do top 10 aparecem em negrito no logo do tema deles).</p>
<section><h2>Top 10 geral</h2><ol>{top}</ol></section>{cards}</main></body></html>'''
    (HERE / 'final.html').write_text(html)
    print(f'top 10 + {sum(len(v) for v in per_logo.values())} por logo = {10 + sum(len(v) for v in per_logo.values())} nomes')


if __name__ == '__main__':
    main()
