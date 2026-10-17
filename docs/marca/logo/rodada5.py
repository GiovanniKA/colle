"""Rodada 5 do logo: o Clássico sem "cara de IA".

    python3 docs/marca/logo/rodada5.py      (da pasta do projeto)

O que denunciava IA na rodada 4: a faísca de 4 pontas (símbolo de produtos de IA), o halo de luz
desfocada e o brilho espelhado. Aqui: fundo quase chapado, ouro em dois tons, traço nítido, sem
halo, e o brilho contado de outro jeito em cada caminho.
Saída: docs/marca/logo/r5-<caminho>-<versão>.svg e docs/marca/logo/rodada-5.html.
"""

from pathlib import Path

HERE = Path(__file__).parent

THEMES = {
    'escuro': dict(bg1='#1c1812', bg2='#0b0a08', gold1='#e9be5c', gold2='#c8952e', frame='#8f6416', back='#2e2b27',
                   back_rim='#6f5a33', shine='#fff3d1', band='#f6d98d', ink='#0b0a08'),
    'claro': dict(bg1='#fbf8f2', bg2='#efe8da', gold1='#e2b24a', gold2='#bf8a22', frame='#8a5f12', back='#dcd5c6',
                  back_rim='#b9a57a', shine='#8a5f12', band='#f3d27f', ink='#fbf8f2'),
    'tingido': dict(bg1='#2c2c2e', bg2='#121213', gold1='#f2f2f4', gold2='#c7c7cc', frame='#8e8e93', back='#3a3a3c',
                    back_rim='#636366', shine='#ffffff', band='#ffffff', ink='#121213'),
}
PIVOT = (512, 900)
FRONT = dict(x=338, y=214, w=372, h=536, r=54, rot=7)
BACK = dict(x=300, y=236, w=372, h=536, r=54, rot=-11)


def defs(p, u):
    return (f'<defs><linearGradient id="bg{u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{p["bg1"]}"/>'
            f'<stop offset="1" stop-color="{p["bg2"]}"/></linearGradient>'
            f'<linearGradient id="gold{u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{p["gold1"]}"/>'
            f'<stop offset="1" stop-color="{p["gold2"]}"/></linearGradient>'
            f'<clipPath id="card{u}"><rect x="{FRONT["x"]}" y="{FRONT["y"]}" width="{FRONT["w"]}" height="{FRONT["h"]}" rx="{FRONT["r"]}"/></clipPath>'
            f'<filter id="sh{u}" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="10" stdDeviation="10" flood-color="#000" flood-opacity=".28"/></filter></defs>')


def rot(c):
    return f'rotate({c["rot"]} {PIVOT[0]} {PIVOT[1]})'


def base(p, u, card_extra=''):
    b, f = BACK, FRONT
    inset = 26
    return (f'<rect width="1024" height="1024" fill="url(#bg{u})"/>'
            f'<g transform="{rot(b)}"><rect x="{b["x"]}" y="{b["y"]}" width="{b["w"]}" height="{b["h"]}" rx="{b["r"]}" fill="{p["back"]}" '
            f'stroke="{p["back_rim"]}" stroke-width="6"/></g>'
            f'<g transform="{rot(f)}"><rect x="{f["x"]}" y="{f["y"]}" width="{f["w"]}" height="{f["h"]}" rx="{f["r"]}" fill="url(#gold{u})" filter="url(#sh{u})"/>'
            f'<g clip-path="url(#card{u})">{card_extra}</g>'
            f'<rect x="{f["x"] + inset}" y="{f["y"] + inset}" width="{f["w"] - 2 * inset}" height="{f["h"] - 2 * inset}" rx="{f["r"] - 20}" '
            f'fill="none" stroke="{p["frame"]}" stroke-opacity=".55" stroke-width="7"/></g>')


def tracos(p, u):
    """Traços de brilho: três traços curtos saindo do canto, como nos desenhos clássicos de 'brilhando'."""
    f = FRONT
    cx, cy = f['x'] + f['w'] - 6, f['y'] + 6  # canto de cima à direita da carta da frente
    lines = ''.join(f'<line x1="{cx + dx1}" y1="{cy + dy1}" x2="{cx + dx2}" y2="{cy + dy2}" stroke="{p["shine"]}" stroke-width="28" stroke-linecap="round"/>'
                    for dx1, dy1, dx2, dy2 in [(34, -34, 84, -84), (46, 22, 116, 22), (-22, -46, -22, -116)])
    return base(p, u) + f'<g transform="{rot(f)}">{lines}</g>'


def faixa(p, u):
    """Faixa holo: duas faixas de luz chapadas atravessando a carta Ouro."""
    f = FRONT
    x0, y0, x1, y1 = f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']
    band = (f'<polygon points="{x0},{y0 + 330} {x1},{y0 + 90} {x1},{y0 + 200} {x0},{y0 + 440}" fill="{p["band"]}" opacity=".85"/>'
            f'<polygon points="{x0},{y0 + 470} {x1},{y0 + 230} {x1},{y0 + 262} {x0},{y0 + 502}" fill="{p["band"]}" opacity=".6"/>')
    return base(p, u, band)


def curva(p, u):
    """Reflexo em 'C': um arco de luz na carta, como o reflexo num metal curvo, e é o C de Collé."""
    f = FRONT
    cx, cy, r = f['x'] + f['w'] / 2 + 6, f['y'] + f['h'] / 2 - 10, 118
    arc = (f'<path d="M{cx + r * 0.72},{cy - r * 0.70} A{r},{r} 0 1 0 {cx + r * 0.72},{cy + r * 0.70}" fill="none" '
           f'stroke="{p["shine"]}" stroke-width="36" stroke-linecap="round"/>')
    return base(p, u) + f'<g transform="{rot(f)}">{arc}</g>'


PATHS = [
    ('tracos', 'Traços de brilho', 'Três traços curtos saindo do canto da carta, como o "brilhando" dos desenhos e quadrinhos. Diz carta rara sem usar o símbolo de IA.', tracos),
    ('faixa', 'Faixa holo', 'Duas faixas de luz chapadas atravessam a carta Ouro: o reflexo de uma carta holo, desenhado como ilustração, não como foto.', faixa),
    ('curva', 'Reflexo em C', 'Um arco de luz na carta, como o reflexo num metal curvo. Ao mesmo tempo, é o C de Collé.', curva),
]


def svg(fn, theme, u, size=1024):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 1024 1024">'
            f'{defs(THEMES[theme], u)}{fn(THEMES[theme], u)}</svg>')


def main():
    blocks = ''
    for key, name, idea, fn in PATHS:
        for theme in THEMES:
            (HERE / f'r5-{key}-{theme}.svg').write_text(svg(fn, theme, f'{key}{theme}'))
        big = svg(fn, 'escuro', f'{key}big', 220)
        small = ''.join(svg(fn, t, f'{key}{t}s', 96) for t in ('claro', 'tingido'))
        tiny = svg(fn, 'escuro', f'{key}tiny', 32)
        blocks += (f'<section><div class="icons">{big}<div class="col">{small}{tiny}</div></div>'
                   f'<h3>{name}</h3><p class="small">{idea}</p></section>')
    html = f'''<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Collé: logo, rodada 5</title><style>
body{{margin:0;background:#f2f2f7;color:#000;font:17px/1.35 -apple-system,BlinkMacSystemFont,system-ui,sans-serif}}main{{max-width:900px;margin:0 auto;padding:24px 16px 48px}}
h1{{font-size:34px;line-height:41px;margin:0 0 4px}}p{{color:#6c6c70}}.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(400px,1fr));gap:16px}}
section{{background:#fff;border-radius:16px;padding:16px}}h3{{margin:12px 0 2px;font-size:20px}}.small{{font-size:13px;margin:0}}
.icons{{display:flex;gap:14px;align-items:flex-end}}.col{{display:flex;flex-direction:column;gap:10px;align-items:flex-start}}
svg{{border-radius:22.37%;display:block;box-shadow:0 2px 8px rgba(0,0,0,.18)}}</style></head>
<body><main><h1>Collé: logo, rodada 5</h1><p>O Clássico sem a "cara de IA": sem a faísca de 4 pontas, sem halo de luz, ouro em dois tons e traço nítido. Três jeitos de contar o brilho.</p>
<div class="grid">{blocks}</div></main></body></html>'''
    (HERE / 'rodada-5.html').write_text(html)
    print('ok')


if __name__ == '__main__':
    main()
