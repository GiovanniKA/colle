"""Rodada 3: banca (9 especialistas) e público (20 perfis) sobre a lista curta.

    python3 docs/marca/nomes/banca.py      (da pasta do projeto)

A banca e o público são personagens simulados (o raciocínio de cada um está em rodada-3.md), não
pessoas reais. Pontos: favorito da banca = 2; 1º/2º/3º do público = 3/2/1; veto do advogado = fora.
Saída: docs/marca/nomes/rodada-3-ranking.csv
"""

import csv
from pathlib import Path

HERE = Path(__file__).parent

# Lista curta: nome → (tema, ideia). Tema liga o nome a um logo (brilho→Faísca, holo→Prisma,
# valor→Em alta, carta→Selo, coleção→Leque).
SHORTLIST = {
    # brilho
    'Brilli': ('brilho', 'brilho + brilliant, com o desenho do Belli'), 'Glimmi': ('brilho', 'glimmer, cintilar'),
    'Lummi': ('brilho', 'lume, luz'), 'Lumiê': ('brilho', 'luz, com sotaque francês'), 'Luzi': ('brilho', 'luz + i'),
    'Starri': ('brilho', 'star, estrela'), 'Glinti': ('brilho', 'glint, reflexo rápido'), 'Faissi': ('brilho', 'faísca'),
    'Cintili': ('brilho', 'cintilar'), 'Briluz': ('brilho', 'brilho + luz'), 'Luzard': ('brilho', 'luz + card; eco de dragão'),
    'Caluz': ('brilho', 'carta + luz'), 'Tcharã': ('brilho', 'o "ta-dã" brasileiro de revelar a carta'),
    'Zingi': ('brilho', 'som de brilho (zing)'), 'Plingi': ('brilho', 'o "pling" do brilho'), 'Hoshi': ('brilho', 'estrela em japonês'),
    'Stellio': ('brilho', 'stella, estrela em latim'),
    # holo
    'Holli': ('holo', 'holo + i'), 'Foili': ('holo', 'foil + i'), 'Prismi': ('holo', 'prisma'), 'Opali': ('holo', 'opala, pedra furta-cor'),
    'Holé': ('holo', 'holo + olé, o grito de quando sai uma boa'), 'Foilé': ('holo', 'foil + olé'), 'Holuz': ('holo', 'holo + luz'),
    'Foluz': ('holo', 'foil + luz'), 'Holumi': ('holo', 'holo + lume'), 'Priluz': ('holo', 'prisma + luz'),
    'Kirabi': ('holo', 'kira (holo em japonês) + bi'), 'Kirakira': ('holo', 'brilhando, em japonês'), 'Irissi': ('holo', 'íris, arco-íris'),
    # valor
    'Valuz': ('valor', 'valor + luz'), 'Cofri': ('valor', 'cofre + i'), 'Lucri': ('valor', 'lucro + i'), 'Grani': ('valor', 'grana + i'),
    'Ouluz': ('valor', 'ouro + luz'), 'Aurio': ('valor', 'aurum, ouro em latim'), 'Aurri': ('valor', 'ouro (aurum) + i'),
    'Goldo': ('valor', 'gold + o'), 'Rendi': ('valor', 'rende, rendimento'), 'Uppi': ('valor', 'up, alta'), 'Stonki': ('valor', 'o meme stonks'),
    'Tesouri': ('valor', 'tesouro'), 'Cofril': ('valor', 'cofre + brilho'), 'Valo': ('valor', 'valor, curto'),
    # carta / TCG
    'Gemmi': ('carta', 'gem mint, a nota 10'), 'Minti': ('carta', 'mint, carta perfeita'), 'Pullo': ('carta', 'pull + pulo'),
    'Chasi': ('carta', 'chase card, a carta cobiçada'), 'Hitti': ('carta', 'hit, a carta boa do pacote'), 'Rarri': ('carta', 'rare + i'),
    'Slabbi': ('carta', 'slab, a carta graduada'), 'Sleevi': ('carta', 'sleeve, a capinha'), 'Kardi': ('carta', 'card + i'),
    'Prommi': ('carta', 'promo'), 'Cartuz': ('carta', 'carta + luz'), 'Gemluz': ('carta', 'gem + luz'), 'Deckê': ('carta', 'deck'),
    # coleção (colecionismo brasileiro)
    'Collé': ('coleção', 'coleção + "colé"'), 'Figu': ('coleção', 'figurinha, gíria'), 'Tazi': ('coleção', 'tazo + i'),
    'Bafi': ('coleção', 'bafo, o jogo de virar figurinha'), 'Repi': ('coleção', 'repetida'), 'Monti': ('coleção', 'monte de cartas'),
    'Coleci': ('coleção', 'colecionar'), 'Leqi': ('coleção', 'leque'), 'Acervi': ('coleção', 'acervo'), 'Colo': ('coleção', 'coleção, e colo (aconchego)'),
    'Figuz': ('coleção', 'figurinha + luz'), 'Tazluz': ('coleção', 'tazo + luz'), 'Albi': ('coleção', 'álbum'),
    # inspirados em Pokémon (só som)
    'Eevi': ('pokémon', 'eco de Eevee'), 'Pikapika': ('pokémon', 'o bordão do Pikachu'), 'Snorri': ('pokémon', 'eco de Snorlax'),
    'Treinna': ('pokémon', 'treinador'), 'Evva': ('pokémon', 'evolução'),
}

# Advogado de marcas: fora, com o motivo.
VETO = {
    'Pikapika': 'bordão do Pikachu: marca da The Pokémon Company',
    'Eevi': 'confundível com Eevee (marca)',
    'Snorri': 'eco de Snorlax e nome nórdico conhecido',
    'Kardi': 'soa igual a Cardi (Cardi B)',
    'Stonki': 'meme "stonks", difícil de registrar',
    'Hoshi': 'palavra japonesa comum e nome de marcas',
    'Kirakira': 'palavra japonesa comum, difícil de registrar',
    'Figu': 'gíria comum, difícil de registrar',
    'Sleevi': 'grafia em inglês difícil (ee) e marcas de capinha',
    'Goldo': 'marcas de ouro/joalheria com nome igual',
    'Valo': 'parecido com Valorant e marcas "Valo"',
    'Colo': 'palavra comum (colo)',
}

# Banca: os favoritos de cada especialista (2 pontos cada).
BANCA = {
    'Fonoaudióloga': ['Brilli', 'Caluz', 'Valuz', 'Holuz', 'Cofri', 'Tazi', 'Gemmi', 'Collé', 'Luzi', 'Lucri', 'Holé', 'Monti'],
    'Linguista': ['Caluz', 'Valuz', 'Holuz', 'Cofri', 'Lucri', 'Tazi', 'Tcharã', 'Brilli', 'Ouluz', 'Briluz', 'Collé', 'Grani'],
    'Colecionador de TCG': ['Gemmi', 'Holli', 'Foili', 'Pullo', 'Chasi', 'Kirabi', 'Luzard', 'Slabbi', 'Holé', 'Minti', 'Hitti', 'Prismi'],
    'Jogador competitivo': ['Pullo', 'Chasi', 'Hitti', 'Holé', 'Gemmi', 'Luzard', 'Deckê', 'Rarri', 'Kirabi', 'Foili', 'Tcharã', 'Holuz'],
    'Publicitário': ['Holé', 'Tcharã', 'Brilli', 'Luzard', 'Cofri', 'Collé', 'Valuz', 'Gemmi', 'Kirabi', 'Tazi', 'Holuz', 'Lumiê'],
    'Naming/branding': ['Valuz', 'Luzard', 'Holé', 'Holuz', 'Brilli', 'Cofri', 'Kirabi', 'Tcharã', 'Cofril', 'Priluz', 'Gemluz', 'Aurio'],
    'Designer de ícones': ['Holé', 'Valuz', 'Holuz', 'Gemmi', 'Brilli', 'Cofri', 'Caluz', 'Tazi', 'Prismi', 'Opali', 'Lumiê', 'Kirabi'],
    'Especialista em App Store': ['Valuz', 'Luzard', 'Kirabi', 'Holuz', 'Cofri', 'Gemmi', 'Brilli', 'Collé', 'Holé', 'Priluz', 'Cofril', 'Tcharã'],
    'Investidor de colecionáveis': ['Valuz', 'Cofri', 'Gemmi', 'Lucri', 'Aurio', 'Ouluz', 'Rendi', 'Uppi', 'Tesouri', 'Cofril', 'Slabbi', 'Grani'],
}

# Público: 20 perfis, cada um com seus 3 preferidos (3, 2, 1 pontos).
PUBLICO = {
    'Colecionador veterano, 35 anos': ['Gemmi', 'Luzard', 'Holli'],
    'Adolescente que abre booster': ['Luzard', 'Holé', 'Pullo'],
    'Pai que compra booster para o filho': ['Brilli', 'Cofri', 'Tcharã'],
    'Investidora em cartas graduadas': ['Gemmi', 'Valuz', 'Cofri'],
    'Jogadora competitiva': ['Pullo', 'Holé', 'Chasi'],
    'Lojista de cartas': ['Valuz', 'Cofri', 'Gemmi'],
    'Nostálgico de tazos e figurinhas': ['Tazi', 'Bafi', 'Collé'],
    'Fã de anime': ['Kirabi', 'Holé', 'Lumiê'],
    'Designer, usuária exigente de iPhone': ['Valuz', 'Holuz', 'Brilli'],
    'Iniciante que acabou de começar': ['Brilli', 'Tcharã', 'Collé'],
    'Influencer de unboxing': ['Tcharã', 'Holé', 'Luzard'],
    'Colecionadora de cartas fofas': ['Brilli', 'Lumiê', 'Gemmi'],
    'Trader de grupo de troca': ['Pullo', 'Valuz', 'Repi'],
    'Avó que ouve o nome uma vez (memória)': ['Cofri', 'Brilli', 'Tazi'],
    'Estudante de economia': ['Valuz', 'Lucri', 'Cofri'],
    'Fã de Pokémon GO': ['Holé', 'Luzard', 'Tcharã'],
    'Colecionador de cartas de esporte': ['Gemmi', 'Slabbi', 'Valuz'],
    'Carioca (gírias)': ['Collé', 'Holé', 'Tcharã'],
    'Desenvolvedor paulista': ['Holuz', 'Valuz', 'Kirabi'],
    'Leitor de Portugal (teste lusófono)': ['Cofri', 'Valuz', 'Brilli'],
}

LOGOS = {'brilho': 'L1 Faísca', 'holo': 'L2 Prisma', 'valor': 'L3 Em alta', 'carta': 'L4 Selo', 'coleção': 'L5 Leque'}


def main():
    points = {name: 0 for name in SHORTLIST}
    banca_votes = {name: [] for name in SHORTLIST}
    for judge, picks in BANCA.items():
        for name in picks:
            points[name] += 2
            banca_votes[name].append(judge)
    publico = {name: 0 for name in SHORTLIST}
    for persona, picks in PUBLICO.items():
        for weight, name in zip((3, 2, 1), picks):
            points[name] += weight
            publico[name] += weight
    rows = []
    for name, (theme, idea) in SHORTLIST.items():
        rows.append({'nome': name, 'tema': theme, 'logo': LOGOS.get(theme, '-'), 'ideia': idea, 'pontos': points[name],
                     'banca': len(banca_votes[name]), 'publico': publico[name], 'veto': VETO.get(name, '')})
    rows.sort(key=lambda r: (bool(r['veto']), -r['pontos'], r['nome']))
    with open(HERE / 'rodada-3-ranking.csv', 'w', newline='') as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    for r in rows:
        print(f"{r['pontos']:>3} {r['nome']:<9} {r['tema']:<8} banca {r['banca']} público {r['publico']:>2} {('VETO: ' + r['veto']) if r['veto'] else ''}")


if __name__ == '__main__':
    main()
