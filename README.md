# Collé

App para acompanhar uma coleção de Pokémon TCG como uma carteira de investimentos: quanto custou, quanto vale hoje em reais e quanto valorizou. Instalado no iPhone como PWA (site que funciona como app).

**Situação:** em uso pessoal e pausado desde 14/12/2026, sem novas funcionalidades planejadas.

## Veja funcionando
**[Abrir a demonstração](https://colle-demo.vercel.app)**: funciona no celular e no computador, sem cadastro. Os dados são inventados (o histórico de preços é simulado e avança todo dia) e ficam só no seu navegador.

| Busca | Coleção | Carteira | Lojinha | Preço da carta |
|---|---|---|---|---|
| ![Busca](docs/prints/1-busca.jpg) | ![Coleção](docs/prints/2-colecao.jpg) | ![Carteira](docs/prints/3-carteira.jpg) | ![Lojinha](docs/prints/4-lojinha.jpg) | ![Preço da carta](docs/prints/5-carta.jpg) |

A carteira de teste usa a chave `teste`, que já entra sozinha. Ela roda inteira no navegador, com dados e preços inventados, sem conta e sem servidor. As regras são as mesmas do app de verdade: o banco inteiro é recriado dentro do navegador.

```bash
cd web && npm install && npm run demo
```

## O que faz
- Busca de cartas e produtos lacrados, só com as versões que existem de cada um.
- Coleção com compra, venda e troca; o custo de um lote é dividido entre as cartas.
- Carteira: investido contra valor de mercado, com gráfico diário.
- Preço por condição da carta, sempre mostrando de onde veio.
- Lista de desejos e alerta de mudança de preço.
- "Lojinha": link público com prazo, imagem e PDF do que está à venda.
- Dois perfis separados (coleção pessoal e revenda).

## Como é feito
| Parte | Tecnologia |
|---|---|
| App (`web/`) | React 19, TypeScript, Vite, Tailwind 4 |
| Banco (`supabase/`) | Postgres no Supabase, 48 migrações, regras em funções SQL |
| Coleta (`scraper/`) | Python |
| Publicação | Vercel, com GitHub Actions rodando os testes antes |

Cerca de 340 testes do app e do SQL e testes da coleta em Python.

## Rodar o app de verdade
```bash
cd web && npm install && npm run dev
```
Precisa de um projeto Supabase próprio e de um arquivo `.env` (modelo em `.env.example`).

```bash
cd web && npm test
```

## Para ler
- [A jornada e o que aprendi](docs/JORNADA.md)
- [Identidade visual](DESIGN.md)

Projeto pessoal, sem vínculo com The Pokémon Company nem com a LigaPokémon.

Esta é a versão pública do projeto: o coletor de preços de lojas e os dados pessoais ficaram de fora.

## Licença

MIT, veja [LICENSE](LICENSE). A licença cobre o código. Marcas, nomes e imagens de cartas pertencem aos seus donos.

Feito com o [Claude Code](https://claude.com/claude-code): as decisões de produto e as regras são minhas, e o código foi escrito com a IA.
