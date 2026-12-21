# Collé

App que acompanha uma coleção de Pokémon TCG como uma carteira de investimentos: quanto custou, quanto vale hoje em reais e quanto valorizou. Funciona no iPhone como PWA (site instalável).

## Demonstração

**[Abrir a demonstração](https://colle-demo.vercel.app)**: roda inteira no navegador, sem cadastro, com dados inventados. O banco é recriado dentro do navegador, então as regras são as do app de verdade.

| Busca | Coleção | Carteira | Lojinha | Preço da carta |
|---|---|---|---|---|
| ![Busca](docs/prints/1-busca.jpg) | ![Coleção](docs/prints/2-colecao.jpg) | ![Carteira](docs/prints/3-carteira.jpg) | ![Lojinha](docs/prints/4-lojinha.jpg) | ![Preço da carta](docs/prints/5-carta.jpg) |

```bash
cd web && npm install && npm run demo
```

## O que faz

- Busca de cartas e lacrados, só com as versões que existem.
- Coleção com compra, venda e troca; o custo de um lote é dividido entre as cartas.
- Carteira com o investido contra o valor de mercado e um gráfico diário.
- Preço por condição da carta, sempre com a origem.
- Lista de desejos com alerta de preço.
- Lojinha: link público com prazo, imagem e PDF.
- Dois perfis separados: coleção pessoal e revenda.

## Como é feito

| Parte | Tecnologia |
|---|---|
| App (`web/`) | React 19, TypeScript, Vite, Tailwind 4 |
| Banco (`supabase/`) | Postgres no Supabase, 48 migrações, regras em funções SQL |
| Coleta (`scraper/`) | Python |
| Publicação | Vercel, com testes no GitHub Actions antes |

Com banco próprio (projeto Supabase e `.env`, modelo em `.env.example`):

```bash
cd web && npm install && npm run dev
cd web && npm test    # cerca de 340 testes do app e do SQL
```

Mais: [o que aprendi](docs/JORNADA.md) e a [identidade visual](DESIGN.md).

## Licença

MIT, veja [LICENSE](LICENSE). Cobre o código; marcas, nomes e imagens de cartas pertencem aos seus donos. Projeto pessoal, sem vínculo com The Pokémon Company.

Feito em conjunto com o [Claude Code](https://claude.com/claude-code), usado como ferramenta de desenvolvimento.
