"""Rodada 4 do logo: o L1 (Faísca) com acabamento profissional, para o nome Collé.

    python3 docs/marca/logo/rodada4.py      (da pasta do projeto)

Saída: docs/marca/logo/r4-<variação>-<versão>.svg e docs/marca/logo/rodada-4.html.
Construção num quadro de 1024 (como o ícone do iOS), com a grade de ícone da Apple como guia:
conteúdo dentro do círculo de ~80%, luz vindo de cima à esquerda.
"""

from pathlib import Path

HERE = Path(__file__).parent

THEMES = {
    'escuro': dict(bg_top='#2b2214', bg_bottom='#060504', glow='#d9ae4e', glow_op=.22,
                   g_hi='#fff1c4', g_1='#f2cf76', g_2='#d4a23c', g_3='#9a6c18', g_lo='#6b4a0e',
                   edge_hi='#fff8e1', edge_lo='#5a3d08', glass_1='#3a3631', glass_2='#141210', glass_rim='#e0b75a',
                   spark_1='#ffffff', spark_2='#fff0bf', spark_3='#f2cf76', cut='#140f06'),
    'claro': dict(bg_top='#ffffff', bg_bottom='#efe8d9', glow='#e2b85a', glow_op=.30,
                  g_hi='#fff4cf', g_1='#f0c962', g_2='#cf9b33', g_3='#94661a', g_lo='#6b4a0e',
                  edge_hi='#fffaf0', edge_lo='#7a5510', glass_1='#d9d2c3', glass_2='#bdb4a2', glass_rim='#c99a35',
                  spark_1='#fff6dc', spark_2='#f2c75e', spark_3='#c48f22', cut='#efe8d9'),
    'tingido': dict(bg_top='#3a3a3c', bg_bottom='#0c0c0d', glow='#ffffff', glow_op=.10,
                    g_hi='#ffffff', g_1='#f2f2f4', g_2='#d1d1d6', g_3='#a1a1a8', g_lo='#6e6e74',
                    edge_hi='#ffffff', edge_lo='#5a5a60', glass_1='#4a4a4e', glass_2='#1c1c1e', glass_rim='#c7c7cc',
                    spark_1='#ffffff', spark_2='#f2f2f4', spark_3='#d1d1d6', cut='#1c1c1e'),
}


def sparkle_path(cx, cy, r, pinch=0.16):
    """Four-point star with concave sides (the 'sparkle'): tips at r, waist pulled in by pinch."""
    k = r * pinch
    return (f'M{cx},{cy - r} C{cx + k},{cy - k} {cx + k},{cy - k} {cx + r},{cy} '
            f'C{cx + k},{cy + k} {cx + k},{cy + k} {cx},{cy + r} '
            f'C{cx - k},{cy + k} {cx - k},{cy + k} {cx - r},{cy} '
            f'C{cx - k},{cy - k} {cx - k},{cy - k} {cx},{cy - r}Z')


def defs(p, u):
    return f'''<defs>
<linearGradient id="bg{u}" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="{p['bg_top']}"/><stop offset="1" stop-color="{p['bg_bottom']}"/></linearGradient>
<radialGradient id="glow{u}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="{p['glow']}" stop-opacity="{p['glow_op']}"/><stop offset="1" stop-color="{p['glow']}" stop-opacity="0"/></radialGradient>
<linearGradient id="gold{u}" x1=".15" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="{p['g_hi']}"/><stop offset=".22" stop-color="{p['g_1']}"/><stop offset=".55" stop-color="{p['g_2']}"/><stop offset=".85" stop-color="{p['g_3']}"/><stop offset="1" stop-color="{p['g_lo']}"/></linearGradient>
<linearGradient id="sheen{u}" x1="0" y1="0" x2="1" y2="1"><stop offset=".30" stop-color="#fff" stop-opacity="0"/><stop offset=".44" stop-color="#fff" stop-opacity=".38"/><stop offset=".50" stop-color="#fff" stop-opacity=".08"/><stop offset=".56" stop-color="#fff" stop-opacity=".22"/><stop offset=".66" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="edge{u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{p['edge_hi']}" stop-opacity=".95"/><stop offset=".5" stop-color="{p['edge_hi']}" stop-opacity=".15"/><stop offset="1" stop-color="{p['edge_lo']}" stop-opacity=".9"/></linearGradient>
<linearGradient id="glass{u}" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="{p['glass_1']}"/><stop offset="1" stop-color="{p['glass_2']}"/></linearGradient>
<linearGradient id="rim{u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{p['glass_rim']}" stop-opacity=".9"/><stop offset=".6" stop-color="{p['glass_rim']}" stop-opacity=".25"/><stop offset="1" stop-color="{p['glass_rim']}" stop-opacity=".55"/></linearGradient>
<radialGradient id="spark{u}" cx=".42" cy=".38" r=".7"><stop offset="0" stop-color="{p['spark_1']}"/><stop offset=".55" stop-color="{p['spark_2']}"/><stop offset="1" stop-color="{p['spark_3']}"/></radialGradient>
<filter id="soft{u}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="22"/></filter>
<filter id="drop{u}" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="18" stdDeviation="26" flood-color="#000" flood-opacity=".38"/></filter>
</defs>'''


def gold_card(x, y, w, h, r, u, rot, cx, cy, sheen=True):
    t = f'rotate({rot} {cx} {cy})'
    out = f'<g transform="{t}" filter="url(#drop{u})"><rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="url(#gold{u})"/></g>'
    out += f'<g transform="{t}">'
    if sheen:
        out += f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="url(#sheen{u})"/>'
    inset = w * 0.075
    out += (f'<rect x="{x + inset}" y="{y + inset}" width="{w - 2 * inset}" height="{h - 2 * inset}" rx="{r * 0.55}" fill="none" '
            f'stroke="#3d2a04" stroke-opacity=".22" stroke-width="7"/>'
            f'<rect x="{x + 3}" y="{y + 3}" width="{w - 6}" height="{h - 6}" rx="{r - 3}" fill="none" stroke="url(#edge{u})" stroke-width="6"/></g>')
    return out


def glass_card(x, y, w, h, r, u, rot, cx, cy):
    t = f'rotate({rot} {cx} {cy})'
    return (f'<g transform="{t}" filter="url(#drop{u})"><rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="url(#glass{u})"/></g>'
            f'<g transform="{t}"><rect x="{x + 2.5}" y="{y + 2.5}" width="{w - 5}" height="{h - 5}" rx="{r - 2.5}" fill="none" stroke="url(#rim{u})" stroke-width="5"/></g>')


def sparkle(cx, cy, r, u, p, glow=True):
    out = ''
    if glow:
        out += f'<circle cx="{cx}" cy="{cy}" r="{r * 0.9}" fill="url(#glow{u})" filter="url(#soft{u})"/>'
    return out + f'<path d="{sparkle_path(cx, cy, r)}" fill="url(#spark{u})"/>'


def background(u):
    return (f'<rect width="1024" height="1024" fill="url(#bg{u})"/>'
            f'<circle cx="512" cy="470" r="430" fill="url(#glow{u})"/>')


# --- Variações (todas partem do L1: carta Ouro grande + faísca saindo do canto) -------------
def v_classico(p, u):
    """L1 refinado: carta de vidro atrás, carta Ouro na frente, faísca grande no canto."""
    cx, cy = 512, 900
    return (background(u) + '<g transform="translate(-28 18)">' + glass_card(318, 236, 360, 520, 52, u, -12, cx, cy) +
            gold_card(346, 214, 360, 520, 52, u, 7, cx, cy) +
            sparkle(708, 248, 150, u, p) + sparkle(782, 402, 46, u, p, glow=False) + '</g>')


def v_solo(p, u):
    """Só a carta Ouro, de pé, com a faísca sobreposta ao canto: o mais limpo e o melhor pequeno."""
    cx, cy = 512, 512
    return (background(u) + '<g transform="translate(-34 22)">' + gold_card(312, 214, 400, 580, 60, u, 0, cx, cy) +
            sparkle(700, 268, 158, u, p) + sparkle(372, 712, 40, u, p, glow=False) + '</g>')


def v_recorte(p, u):
    """A faísca recortada dentro da carta Ouro (vazada): lê bem até em uma cor só."""
    cx, cy = 512, 900
    card = gold_card(332, 210, 380, 560, 58, u, 6, cx, cy, sheen=False)
    cut = f'<g transform="rotate(6 {cx} {cy})"><path d="{sparkle_path(522, 470, 150)}" fill="{p["cut"]}"/></g>'
    return background(u) + glass_card(300, 240, 380, 560, 58, u, -10, cx, cy) + card + cut + sparkle(694, 238, 52, u, p, glow=False)


def v_duas(p, u):
    """Duas cartas em leque bem abertas e a faísca no meio, por cima das duas."""
    cx, cy = 512, 940
    return (background(u) + glass_card(302, 250, 350, 510, 50, u, -16, cx, cy) +
            gold_card(372, 230, 350, 510, 50, u, 10, cx, cy) + sparkle(560, 470, 170, u, p))


VARIANTS = [
    ('classico', 'Clássico', 'O L1 refinado: carta de vidro escuro atrás, a carta Ouro na frente e a faísca grande saindo do canto.', v_classico),
    ('solo', 'Solo', 'Só a carta Ouro, de pé, com a faísca no canto. O mais limpo e o que melhor aguenta o tamanho pequeno.', v_solo),
    ('recorte', 'Recorte', 'A faísca vazada dentro da carta Ouro. Funciona até em uma cor só, como um carimbo.', v_recorte),
    ('duas', 'Duas cartas', 'Duas cartas em leque aberto e a faísca grande no meio, por cima das duas.', v_duas),
]


def svg(fn, theme, u, size=1024):
    p = THEMES[theme]
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 1024 1024">'
            f'{defs(p, u)}{fn(p, u)}</svg>')


def main():
    blocks = ''
    for key, name, idea, fn in VARIANTS:
        for theme in THEMES:
            (HERE / f'r4-{key}-{theme}.svg').write_text(svg(fn, theme, f'{key}{theme}'))
        big = svg(fn, 'escuro', f'{key}big', 220)
        small = ''.join(svg(fn, t, f'{key}{t}s', 96) for t in ('claro', 'tingido'))
        tiny = svg(fn, 'escuro', f'{key}tiny', 32)
        blocks += (f'<section><div class="icons">{big}<div class="col">{small}{tiny}</div></div>'
                   f'<h3>{name}</h3><p class="small">{idea}</p></section>')
    html = f'''<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Collé: logo, rodada 4</title><style>
body{{margin:0;background:#f2f2f7;color:#000;font:17px/1.35 -apple-system,BlinkMacSystemFont,system-ui,sans-serif}}main{{max-width:900px;margin:0 auto;padding:24px 16px 48px}}
h1{{font-size:34px;line-height:41px;margin:0 0 4px}}p{{color:#6c6c70}}.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(400px,1fr));gap:16px}}
section{{background:#fff;border-radius:16px;padding:16px}}h3{{margin:12px 0 2px;font-size:20px}}.small{{font-size:13px;margin:0}}
.icons{{display:flex;gap:14px;align-items:flex-end}}.col{{display:flex;flex-direction:column;gap:10px;align-items:flex-start}}
svg{{border-radius:22.37%;display:block;box-shadow:0 2px 8px rgba(0,0,0,.18)}}</style></head>
<body><main><h1>Collé: logo, rodada 4</h1><p>O L1 (Faísca) com acabamento de ícone de verdade: luz, reflexo na borda, carta de vidro escuro e a faísca desenhada com precisão. Cada um grande (escuro), no claro, no tingido do iOS e no tamanho da aba do navegador.</p>
<div class="grid">{blocks}</div></main></body></html>'''
    (HERE / 'rodada-4.html').write_text(html)
    print('ok')


if __name__ == '__main__':
    main()
