"""Radar X — tendências do X (Twitter) no Brasil, lidas do Trends24.

GET /api/tendencias          -> fotografias por horário, cada uma com até 50 assuntos
GET /api/tendencias?diag=1   -> diagnóstico da página (para conferir se o HTML mudou)
GET /api/tendencias?resumo=1 -> versão curta, para conferência
Cada chamada faz UMA leitura da página. O nome do assunto e o volume ("312K") vêm
separados; o volume nunca entra no nome.
"""
from http.server import BaseHTTPRequestHandler
from datetime import datetime, timezone
from urllib.parse import urlparse, parse_qs
from urllib.request import Request, urlopen
import html
import json
import re

URL = 'https://trends24.in/brazil/'
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36'
VERSAO = 'trends24-regex-2'


def baixar():
    req = Request(URL, headers={'User-Agent': UA, 'Accept': 'text/html,application/xhtml+xml', 'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.6'})
    with urlopen(req, timeout=12) as r:
        return r.status, r.read().decode('utf-8', 'replace')


def _texto(trecho):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', trecho))).strip()


def _volume(rotulo):
    m = re.fullmatch(r'\s*([\d.,]+)\s*([KkMm]?)\s*', rotulo or '')
    if not m:
        return None
    n = float(m.group(1).replace(',', '.')) if m.group(2) else float(m.group(1).replace('.', '').replace(',', ''))
    return int(n * {'k': 1e3, 'm': 1e6, '': 1}[m.group(2).lower()])


def ler(pagina):
    """Devolve a lista de fotografias: {quando (ISO UTC), itens: [{pos, nome, volume, volume_rotulo, link}]}."""
    blocos = []
    partes = re.split(r'''(?=<div[^>]*class=["']?list-container["'\s>])''', pagina)
    for parte in partes[1:]:
        ts = re.search(r'''data-timestamp=["']?([\d.]+)''', parte)
        lista = re.search(r'<ol[^>]*>(.*?)</ol>', parte, re.S)
        if not lista:
            continue
        itens = []
        for li in re.findall(r'<li[^>]*>(.*?)</li>', lista.group(1), re.S):
            a = re.search(r'''<a[^>]*href=["']?([^"'\s>]+)["']?[^>]*>(.*?)</a>''', li, re.S)
            if not a:
                continue
            nome = _texto(a.group(2))
            v = re.search(r'''class=["']?tweet-count["']?[^>]*>(.*?)<''', li, re.S)
            dc = re.search(r'''data-count=["']?(\d+)''', li)
            rotulo = _texto(v.group(1)) if v else ''
            if nome:
                itens.append({'pos': len(itens) + 1, 'nome': nome, 'volume': int(dc.group(1)) if dc else _volume(rotulo),
                              'volume_rotulo': rotulo, 'link': html.unescape(a.group(1))})
        if itens:
            quando = datetime.fromtimestamp(float(ts.group(1)), timezone.utc).isoformat() if ts else ''
            blocos.append({'quando': quando, 'itens': itens})
    return blocos


def diagnostico(status, pagina):
    t = re.search(r'<title[^>]*>(.*?)</title>', pagina, re.S)
    marcas = ['list-container', 'trend-card', 'trend-card__list', 'trend-name', 'trend-link', 'tweet-count', 'data-timestamp', 'data-count', '<ol', 'cf-challenge', 'Just a moment', 'captcha']
    i = pagina.find('data-timestamp="')
    if i < 0:
        i = pagina.find('<ol')
    j = pagina.find('data-count="')
    return {'perto_do_volume': pagina[max(0, j - 500): j + 500] if j >= 0 else '',
            'tags_lista': sorted(set(re.findall(r'<(\w+)[^>]*class="[^"]*list-container[^"]*"', pagina)))[:10],'http': status, 'bytes': len(pagina.encode('utf-8')), 'titulo': _texto(t.group(1)) if t else '',
            'contagens': {m: pagina.count(m) for m in marcas},
            'amostra': pagina[max(0, i - 500): i + 900] if i >= 0 else pagina[:1500]}


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        q = parse_qs(urlparse(self.path).query)
        codigo = 200
        try:
            status, pagina = baixar()
            if q.get('diag'):
                corpo = diagnostico(status, pagina)
            else:
                blocos = ler(pagina)
                if q.get('resumo'):      # versão curta, para conferência
                    blocos = [{'quando': b['quando'], 'itens': len(b['itens']), 'primeiros': b['itens'][:3] if n == 0 else [i['nome'] for i in b['itens'][:2]]} for n, b in enumerate(blocos)]
                corpo = {'ok': bool(blocos), 'fonte': 'trends24_br', 'leitor': VERSAO, 'coletado_em': datetime.now(timezone.utc).isoformat(),
                         'http': status, 'fotografias': len(blocos), 'blocos': blocos}
                if not blocos:
                    codigo, corpo['erro'] = 502, 'A página abriu, mas não encontrei as listas de assuntos: o HTML pode ter mudado.'
        except Exception as e:
            codigo, corpo = 502, {'ok': False, 'erro': 'Não consegui abrir o Trends24: %s: %s' % (type(e).__name__, str(e)[:120])}
        dados = json.dumps(corpo, ensure_ascii=False).encode('utf-8')
        self.send_response(codigo)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(dados)))
        self.end_headers()
        self.wfile.write(dados)
