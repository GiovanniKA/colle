# Rodada 3: nomes e logo (15/10/2026)

Entrega: `final.html` (para ver) e `final.md` (a lista). Tudo reproduzível com os scripts `nomes/gerador.py` → `nomes/banca.py` → `logo/logos.py` → `final.py`.

**Limite honesto:** a banca e o público são **personagens simulados**, com o raciocínio escrito abaixo. Eles não são pessoas reais. Servem para ordenar e justificar as escolhas. Antes de decidir, vale mostrar os 3 finalistas a 5 ou 10 colecionadores de verdade.

## Nomes

### 1. Geração
- **Raízes (cerca de 120):** brilho, holo/foil/prisma, cartas e TCG, colecionismo brasileiro (figurinha, bafo, tazo, repetida), valor, onomatopeias e, só como som, Pokémon famosos.
- **Técnicas:**
  - nova grafia (bell → Belli);
  - junção de duas raízes (5 jeitos de cortar e colar);
  - repetição (kirakira).
- **Resultado:** **43.929 candidatos**; **29.841** passaram no filtro automático. O filtro tira palavras reais em inglês, Poké/Dex/nomes de Pokémon, marcas conhecidas, sentidos ruins e 3 consoantes ou vogais seguidas.
- **Nota automática dos 9 jurados:** serve só para ordenar (lista completa em `nomes/rodada-3-gerados.csv`).

### 2. Lista curta (75)
Os melhores de cada técnica e tema, mais o que a banca criou por cima do gerador:
- **Holé:** holo + olé.
- **Tcharã:** o "ta-dã" brasileiro.
- **Valuz:** valor + luz.
- **Luzard:** luz + card.
- **Kirabi:** *kira* é holo em japonês.
- **Collé:** coleção + "colé".

### 3. Banca (9 especialistas) e o que cada um buscou
| Jurado | Critério | Destaques |
|---|---|---|
| Fonoaudióloga | Fala de primeira em português | Caluz, Valuz, Holuz, Cofri, Brilli |
| Linguista | Escreve certo só de ouvir | Caluz, Valuz, Cofri, Lucri, Tcharã |
| Colecionador de TCG | Ouve a cultura das cartas | Gemmi, Holli, Pullo, Kirabi, Luzard |
| Jogador competitivo | Tem a energia de abrir pacote | Pullo, Chasi, Holé, Luzard |
| Publicitário | Gruda e dá vontade de falar | Holé, Tcharã, Brilli, Luzard |
| Naming/branding | Duplo sentido e personalidade | Valuz (valor que brilha), Luzard, Holé |
| Designer de ícones | Fica bonito escrito e combina com o ícone | Holé, Valuz, Holuz, Gemmi |
| Especialista em App Store | Único, buscável, cabe sob o ícone | Valuz, Luzard, Kirabi, Holuz |
| Investidor de colecionáveis | Passa a ideia de patrimônio | Valuz, Cofri, Gemmi, Aurio |

### 4. Vetos do advogado (12)
| Nome | Motivo |
|---|---|
| Pikapika | bordão do Pikachu (The Pokémon Company) |
| Eevi | confundível com Eevee |
| Snorri | eco de Snorlax |
| Kardi | soa como Cardi B |
| Stonki | meme "stonks" |
| Hoshi | palavra comum em japonês |
| Kirakira | palavra comum em japonês |
| Figu | gíria comum |
| Sleevi | grafia difícil e marcas de capinha |
| Goldo | joalherias |
| Valo | Valorant |
| Colo | palavra comum |

### 5. Público (20 perfis)
Cada perfil escolheu 3 nomes:
- **Investimento** (colecionador veterano, investidora em graduadas, lojista, estudante de economia): Valuz, Cofri, Gemmi.
- **Quem abre pacote** (adolescente, influencer de unboxing, fã de Pokémon GO): Luzard, Holé, Tcharã.
- **Teste de memória** ("ouviu uma vez, lembra amanhã", avó e leitor de Portugal): Cofri, Brilli, Valuz.
- **Nostálgico de tazos e figurinhas:** Tazi, Bafi, Collé.

### 6. Resultado
- **Valuz** ganhou com folga (32 pontos): agradou à banca (7 de 9) e ao público (18). É o único que junta as duas metades do app, **valor** (carteira) e **luz** (o brilho da carta).
- **Holé** (27) e **Cofri** (26) vêm em seguida, cada um representando um lado: a emoção de tirar a carta e a coleção como patrimônio.
- Detalhes por logo em `final.md`.

## Logo

### 1. Regras usadas
- **HIG:** camadas simples, sem texto, sem sombra nem brilho "assados", conteúdo centralizado, versões escura, clara e tingida, legível em 16 a 32 px.
- **Logo:** uma ideia só, silhueta reconhecível, funciona em uma cor (a versão tingida prova isso).

### 2. Estudo: por que os D eram genéricos e o que os ícones da Apple fazem
- **D1 a D4:** formas chapadas de um tom, pequenas no quadro (cerca de 40%) e sem uma silhueta própria. Pareciam qualquer app de cartas.
- **Ícones de app da Apple** (Music, Photos, Stocks, Journal, Wallet):
  - um símbolo grande, de 55% a 65% do quadro;
  - **luz** dentro das formas, com degradê do claro ao escuro;
  - um fundo com degradê sutil;
  - **camadas** que dão profundidade;
  - um detalhe marcante (a nota musical, a pétala).
- **O que evitamos:** o Wallet já tem cartões empilhados na horizontal, então nada de pilha horizontal.

### 3. Os 5 logos (`logo/rodada-3.html`, arquivos `logo/L1.svg` a `L5.svg`)
| Logo | Ideia | Veio de |
|---|---|---|
| **L1 Faísca** | Carta Ouro grande com a faísca de 4 pontas saindo do canto | D2 |
| **L2 Prisma** | Carta holo: um feixe de luz cruza o Ouro, leque escuro atrás | D3 |
| **L3 Em alta** | Três cartas que sobem como um gráfico, faísca no topo | D4 |
| **L4 Selo** | A carta holo dentro do estojo de carta graduada, etiqueta dourada | D3 + colecionismo |
| **L5 Leque** | Mão de cinco cartas, a do meio em Ouro com a faísca | C + D2 |

### 4. Banca do logo (6)
| Jurado | Opinião |
|---|---|
| Designer de ícones | L1 e L5 têm a silhueta mais forte; o L3 parece um gráfico de barras quando pequeno. |
| Diretor de arte | O L5 é o mais "marca": simétrico e reconhecível de longe. O L1 tem mais personalidade. |
| Especialista em HIG | Todos passam nas versões clara e tingida. O L4 fica cheio de detalhe em 32 px. |
| Colecionador | O L4 é o que um colecionador sério reconhece na hora; o L2 diz "holo" melhor. |
| Publicitário | L1 + Valuz ou Brilli contam uma história só: o valor que brilha. |
| Leigo | Entende L1 e L5 como "cartas especiais"; o L4 parece um celular. |

**Recomendação da banca:** **L1 Faísca** ou **L5 Leque**. Com o nome **Valuz**, o L1 conta "valor que brilha". Com **Collé** ou **Tazi**, o L5 conta "coleção".
