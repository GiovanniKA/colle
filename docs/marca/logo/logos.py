"""Rodada 3 do logo: 5 ícones (L1 a L5) em SVG, cada um nas versões escura, clara, tingida e pequena.

    python3 docs/marca/logo/logos.py      (da pasta do projeto)

Saída: docs/marca/logo/L1.svg … L5.svg (versão principal, escura) e docs/marca/logo/rodada-3.html.
Desenho a partir de D2 (faísca), D3 (prisma) e D4 (leque que sobe), com luz e camadas como os
ícones de app da Apple (sem copiar nenhum).
"""

from pathlib import Path

HERE = Path(__file__).parent

# Paletas por versão: fundo (2 tons), ouro (claro, médio, escuro), cartas de trás, brilho.
THEMES = {
    'escuro': dict(bg1='#2a2418', bg2='#050505', g1='#ffe7a3', g2='#d9ae4e', g3='#8a6416', back1='#3a3a3c', back2='#1c1c1e',
                   rim='#d9ae4e', spark='#fff6d8', ink='#1a1203'),
    'claro': dict(bg1='#ffffff', bg2='#ece6d8', g1='#f3d27c', g2='#c99a35', g3='#7c5a12', back1='#d8d2c4', back2='#b9b2a3',
                  rim='#c99a35', spark='#fffaf0', ink='#3b2a06'),
    'tingido': dict(bg1='#2c2c2e', bg2='#0b0b0c', g1='#ffffff', g2='#cfcfd4', g3='#8e8e93', back1='#48484a', back2='#2c2c2e',
                    rim='#aeaeb2', spark='#ffffff', ink='#1c1c1e'),
}

CX, CY = 50, 90  # fan pivot, below the canvas so the cards open like a hand


def spark(cx, cy, r, fill, thin=0.22):
    k = r * thin
    return (f'<path d="M{cx},{cy - r} C{cx + k},{cy - k} {cx + k},{cy - k} {cx + r},{cy} C{cx + k},{cy + k} {cx + k},{cy + k} '
            f'{cx},{cy + r} C{cx - k},{cy + k} {cx - k},{cy + k} {cx - r},{cy} C{cx - k},{cy - k} {cx - k},{cy - k} {cx},{cy - r}Z" fill="{fill}"/>')


def defs(p, uid):
    return f'''<defs>
<radialGradient id="bg{uid}" cx="30%" cy="20%" r="95%"><stop offset="0" stop-color="{p['bg1']}"/><stop offset="1" stop-color="{p['bg2']}"/></radialGradient>
<linearGradient id="gold{uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{p['g1']}"/><stop offset=".45" stop-color="{p['g2']}"/><stop offset="1" stop-color="{p['g3']}"/></linearGradient>
<linearGradient id="back{uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{p['back1']}"/><stop offset="1" stop-color="{p['back2']}"/></linearGradient>
<linearGradient id="holo{uid}" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="{p['g3']}"/><stop offset=".3" stop-color="{p['g2']}"/><stop offset=".48" stop-color="{p['g1']}"/><stop offset=".52" stop-color="{p['spark']}"/><stop offset=".62" stop-color="{p['g1']}"/><stop offset=".8" stop-color="{p['g2']}"/><stop offset="1" stop-color="{p['g3']}"/></linearGradient>
<linearGradient id="shine{uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
</defs>'''


def card(x, y, w, h, rot, fill, rim=None, rx=7, extra=''):
    stroke = f' stroke="{rim}" stroke-width="1" stroke-opacity=".7"' if rim else ''
    return f'<g transform="rotate({rot} {CX} {CY})"><rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}"{stroke}/>{extra}</g>'


def front_face(x, y, w, h, uid, p, holo=False):
    """The gold card: gradient (or holo bands), a thin inner frame and a soft top light."""
    fill = f'url(#holo{uid})' if holo else f'url(#gold{uid})'
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="7" fill="{fill}"/>'
            f'<rect x="{x + 3.5}" y="{y + 3.5}" width="{w - 7}" height="{h - 7}" rx="4.5" fill="none" stroke="{p["ink"]}" stroke-opacity=".28" stroke-width="1.2"/>'
            f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="7" fill="url(#shine{uid})"/>')


def L1(p, uid):  # Faísca: one big gold card, a sparkle breaking out of its corner
    x, y, w, h = 27, 22, 40, 58
    return (card(x, y, w, h, -14, f'url(#back{uid})', p['rim']) +
            f'<g transform="rotate(6 {CX} {CY})">{front_face(x, y, w, h, uid, p)}</g>' +
            spark(68, 25, 14, p['spark']) + spark(68, 25, 6.5, p['g1']))


def L2(p, uid):  # Prisma: the holo card, light bands crossing it, fan behind
    x, y, w, h = 30, 18, 40, 60
    return (card(x, y, w, h, -16, f'url(#back{uid})', p['rim']) + card(x, y, w, h, 14, f'url(#back{uid})', p['rim']) +
            f'<g transform="rotate(-2 {CX} {CY})">{front_face(x, y, w, h, uid, p, holo=True)}</g>')


def L3(p, uid):  # Em alta: three cards climbing, the tallest gold, a spark at the peak
    out = ''
    for (x, y, w, h, rot, fill) in [(20, 44, 26, 38, -8, f'url(#back{uid})'), (37, 32, 26, 50, 0, f'url(#back{uid})')]:
        out += card(x, y, w, h, rot, fill, p['rim'], rx=6)
    out += f'<g transform="rotate(8 {CX} {CY})">{front_face(54, 18, 26, 64, uid, p)}</g>'
    return out + spark(78, 18, 9, p['spark'])


def L4(p, uid):  # Selo: a graded slab (clear case + gold label) holding the holo card
    case = (f'<rect x="24" y="12" width="52" height="76" rx="9" fill="{p["back2"]}" fill-opacity=".55" stroke="{p["rim"]}" stroke-opacity=".8" stroke-width="1.4"/>'
            f'<rect x="28" y="16" width="44" height="12" rx="4" fill="url(#gold{uid})"/>' + spark(50, 22, 4, p['ink']))
    return case + front_face(31, 32, 38, 52, uid, p, holo=True)


def L5(p, uid):  # Leque: a wide hand of five cards, gold in the middle, a spark on it
    out = ''
    x, y, w, h = 33, 20, 34, 52
    for rot, fill in [(-30, f'url(#back{uid})'), (30, f'url(#back{uid})'), (-15, f'url(#back{uid})'), (15, f'url(#back{uid})')]:
        out += card(x, y, w, h, rot, fill, p['rim'])
    out += front_face(x, y, w, h, uid, p) + spark(50, 46, 11, p['spark']) + spark(50, 46, 5, p['g1'])
    return out


LOGOS = [
    ('L1', 'Faísca', 'Uma carta Ouro grande com a faísca de 4 pontas saindo do canto. A faísca é o símbolo de "carta rara e brilhante" e dá ao ícone uma silhueta que é só dele.', L1),
    ('L2', 'Prisma', 'A carta holo de verdade: um feixe de luz cruza a carta Ouro, com o leque escuro atrás. Lê "holo" na hora.', L2),
    ('L3', 'Em alta', 'Três cartas que sobem como um gráfico; a mais alta é a de Ouro, com a faísca no topo. Coleção que valoriza.', L3),
    ('L4', 'Selo', 'A carta graduada: a carta holo dentro do estojo transparente, com a etiqueta dourada. Fala com quem coleciona a sério.', L4),
    ('L5', 'Leque', 'Uma mão de cinco cartas aberta, a do meio em Ouro e com a faísca. O leque que você escolheu na rodada 1, agora com presença.', L5),
]


def svg(fn, theme, size, uid):
    p = THEMES[theme]
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 100 100">{defs(p, uid)}'
            f'<rect width="100" height="100" fill="url(#bg{uid})"/>{fn(p, uid)}</svg>')


def main():
    blocks = ''
    for code, name, idea, fn in LOGOS:
        (HERE / f'{code}.svg').write_text(svg(fn, 'escuro', 1024, f'{code}main'))
        icons = ''.join(svg(fn, t, s, f'{code}{t}{s}') for t, s in [('escuro', 120), ('claro', 120), ('tingido', 120), ('escuro', 32)])
        blocks += f'<section class="opt"><div class="icons">{icons}</div><h3>{code} · {name}</h3><p class="small">{idea}</p><div class="names" data-logo="{code}"></div></section>'
    html = f'''<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Logo: rodada 3</title><style>
body{{margin:0;background:#f2f2f7;color:#000;font:17px/1.35 -apple-system,BlinkMacSystemFont,system-ui,sans-serif}}main{{max-width:880px;margin:0 auto;padding:24px 16px 48px}}
h1{{font-size:34px;line-height:41px;margin:0 0 4px}}p{{color:#6c6c70;margin:0 0 20px}}.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(400px,1fr));gap:16px}}
.opt{{background:#fff;border-radius:16px;padding:16px}}.opt h3{{margin:12px 0 2px;font-size:20px}}.small{{font-size:13px;margin:0}}
.icons{{display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap}}.icons svg{{border-radius:22.5%;display:block;box-shadow:0 1px 3px rgba(0,0,0,.18)}}</style></head>
<body><main><h1>Logo: rodada 3</h1><p>Cinco ícones a partir de D2, D3 e D4, com luz e camadas como os ícones de app da Apple. Cada um no ícone escuro, no claro, no tingido do iOS e no tamanho da aba do navegador.</p>
<div class="grid">{blocks}</div></main></body></html>'''
    (HERE / 'rodada-3.html').write_text(html)
    print('ok')


if __name__ == '__main__':
    main()
