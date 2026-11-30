# Radar X

Estúdio de transmissão vertical (9:16) para TikTok LIVE: painel de controle, tela do
programa e câmera do iPhone sem cabo.

## Páginas

| Página | Onde abre | Para quê |
|---|---|---|
| `painel.html` | PC ou celular | Controla tudo. Entra pelo link secreto `?painel=…` |
| `programa.html` | Fonte "Link" do TikTok LIVE Studio (1080 × 1920) | Tela que vai ao ar |
| `camera.html` | Safari do iPhone | Envia a câmera, já com a pessoa recortada |

## Como funciona

- O painel grava o estado da tela no Supabase (projeto `radar-x`) e o envia ao programa
  em tempo real por um canal da sala.
- Acesso por link secreto: a chave da sala lê (programa e câmera); a chave do painel grava.
  As tabelas não têm acesso direto; tudo passa por funções (`radarx_sala_*`, `radarx_midia_*`).
- O vídeo vai direto do iPhone para o notebook (WebRTC). O recorte da pessoa roda no iPhone.
- `js/config.js` só tem valores públicos. Nunca coloque a chave `service_role` no repositório.

## Estado das etapas

| Parte | Situação |
|---|---|
| Câmera, recorte e composição | Testada no iPhone e no LIVE Studio em 30/11/2026 |
| Painel, quadros e edição ao vivo | Testada em Chromium com câmera simulada; falta o teste no ar |
| Tweet por link (`api/tweet.py`) | Função testada no ar com um tweet real; falta o teste pelo painel |
| Manchetes por RSS (`api/noticias.py`) | Função testada no ar (6 veículos); falta o teste pelo painel |
| Tendências do X (`api/tendencias.py`) + histórico | Coleta testada no ar (24 fotografias, 50 assuntos); falta o teste pelo painel |
| Enquete com votos do chat | Planejada (hoje os votos são simulados ou digitados) |

## Funções do servidor (Python no Vercel)

- `GET /api/tweet?url=<link do tweet>` — usa os dados públicos do embed do X (não é a API
  oficial; pode mudar sem aviso) e cai para o oEmbed oficial, que só traz texto e autor.
- `GET /api/tendencias` — uma leitura do Trends24 por chamada; devolve a fotografia mais nova
  comparada com a anterior (entradas, saídas, subidas, quedas, persistência) e as
  fotografias do dia para o histórico (`radarx_fotos`, sem repetir horário).
- `GET /api/noticias` — lê título, link, veículo e hora dos feeds RSS; não copia matérias.

## Pastas

- `css/`, `js/`, `img/` — páginas do sistema. `api/` — funções Python.
- `vendor/` — bibliotecas, fonte e modelo de recorte hospedados junto (sem CDN).
  O modelo é o "selfie segmentation" do MediaPipe (Apache-2.0) com os metadados que a
  API atual exige.
