# Collé

App que acompanha uma coleção de Pokémon TCG como uma carteira de investimentos: quanto custou, quanto vale hoje em reais e quanto valorizou. Funciona no iPhone como PWA (site instalável). Em uso pessoal e pausado desde 14/12/2026.

## Demonstração

**[Abrir a demonstração](https://colle-demo.vercel.app)**: roda inteira no navegador, sem cadastro, com dados e preços inventados (o histórico simulado avança todo dia). As regras são as do app de verdade: o banco inteiro é recriado dentro do navegador.

| Busca | Coleção | Carteira | Lojinha | Preço da carta |
|---|---|---|---|---|
| ![Busca](docs/prints/1-busca.jpg) | ![Coleção](docs/prints/2-colecao.jpg) | ![Carteira](docs/prints/3-carteira.jpg) | ![Lojinha](docs/prints/4-lojinha.jpg) | ![Preço da carta](docs/prints/5-carta.jpg) |

```bash
cd web && npm install && npm run demo
```

## O que faz

- Busca de cartas e produtos lacrados, só com as versões que existem de cada um.
- Coleção com compra, venda e troca; o custo de um lote é dividido entre as cartas.
- Carteira: investido contra valor de mercado, com gráfico diário.
- Preço por condição da carta, sempre mostrando de onde veio.
- Lista de desejos com alerta de mudança de preço.
- Lojinha: link público com prazo, imagem e PDF do que está à venda.
- Dois perfis separados: coleção pessoal e revenda.

## Como é feito

| Parte | Tecnologia |
|---|---|
| App (`web/`) | React 19, TypeScript, Vite, Tailwind 4 |
| Banco (`supabase/`) | Postgres no Supabase, 48 migrações, regras em funções SQL |
| Coleta (`scraper/`) | Python |
| Publicação | Vercel, com testes no GitHub Actions antes |

Para rodar com banco próprio, crie um projeto Supabase e um `.env` (modelo em `.env.example`):

```bash
cd web && npm install && npm run dev
cd web && npm test    # cerca de 340 testes do app e do SQL
```

Mais: [a jornada e o que aprendi](docs/JORNADA.md) e a [identidade visual](DESIGN.md).

## Licença e avisos

MIT, veja [LICENSE](LICENSE). Cobre o código; marcas, nomes e imagens de cartas pertencem aos seus donos. Projeto pessoal, sem vínculo com The Pokémon Company nem com a LigaPokémon. Esta versão não inclui o coletor de preços de lojas.

Feito em conjunto com o [Claude Code](https://claude.com/claude-code), usado como ferramenta de desenvolvimento.
