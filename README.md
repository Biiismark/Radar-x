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

| Etapa | Situação |
|---|---|
| 1. Câmera, recorte e composição | Testada no iPhone e no LIVE Studio em 30/11/2026 |
| 2. Painel completo com dados simulados | Testada em Chromium com câmera simulada; falta o teste no ar |
| 3. Coletor Python de tendências + histórico | Planejada |
| 4. Tweet por link | Planejada |
| 5. Enquete com votos do chat | Planejada |

## Pastas

- `css/`, `js/`, `img/` — código do sistema.
- `vendor/` — bibliotecas, fonte e modelo de recorte hospedados junto (sem CDN).
  O modelo é o "selfie segmentation" do MediaPipe (Apache-2.0) com os metadados que a
  API atual exige.
