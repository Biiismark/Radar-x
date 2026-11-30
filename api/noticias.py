"""Radar X — manchetes para o ticker "Últimas notícias".

GET /api/noticias
Lê os feeds RSS públicos de veículos de notícia (título, link, veículo e hora) e
devolve tudo junto, do mais novo para o mais antigo. Não copia o texto das matérias.
"""
from http.server import BaseHTTPRequestHandler
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from urllib.request import Request, urlopen
import html
import json
import re
import xml.etree.ElementTree as ET

UA = 'Mozilla/5.0 (compatible; RadarX/1.0; leitor de RSS)'
FEEDS = [
    ('G1', 'https://g1.globo.com/rss/g1/'),
    ('Folha', 'https://feeds.folha.uol.com.br/emcimadahora/rss091.xml'),
    ('Agência Brasil', 'https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml'),
    ('CNN Brasil', 'https://www.cnnbrasil.com.br/feed/'),
    ('BBC Brasil', 'https://feeds.bbci.co.uk/portuguese/rss.xml'),
    ('Poder360', 'https://www.poder360.com.br/feed/'),
]


def _local(tag):
    return tag.rsplit('}', 1)[-1].lower()


def _data(texto):
    texto = (texto or '').strip()
    if not texto:
        return None
    try:
        d = parsedate_to_datetime(texto)
    except Exception:
        try:
            d = datetime.fromisoformat(texto.replace('Z', '+00:00'))
        except Exception:
            return None
    if d.tzinfo is None:
        d = d.replace(tzinfo=timezone.utc)
    return d.astimezone(timezone.utc)


def _limpo(texto):
    texto = re.sub(r'<[^>]+>', '', texto or '')
    return re.sub(r'\s+', ' ', html.unescape(texto)).strip()


IGNORAR = re.compile(r'^(v[ií]deos?:|ab\d:|assista|ao vivo:|podcast)', re.I)


def ler_feed(xml_bytes, fonte, limite=8):
    raiz = ET.fromstring(xml_bytes)
    itens = []
    for no in raiz.iter():
        if _local(no.tag) not in ('item', 'entry'):
            continue
        titulo, link, quando = '', '', None
        for f in no:
            nome = _local(f.tag)
            if nome == 'title':
                titulo = _limpo(f.text)
            elif nome == 'link':
                link = (f.text or '').strip() or f.attrib.get('href', '') or link
            elif nome in ('pubdate', 'published', 'updated', 'date') and quando is None:
                quando = _data(f.text)
        if titulo and not IGNORAR.match(titulo):
            itens.append({'titulo': titulo, 'link': link, 'fonte': fonte, 'publicado': quando.isoformat() if quando else ''})
        if len(itens) >= limite:
            break
    return itens


def baixar(fonte, url):
    try:
        req = Request(url, headers={'User-Agent': UA, 'Accept': 'application/rss+xml, application/xml, text/xml, */*'})
        with urlopen(req, timeout=7) as r:
            itens = ler_feed(r.read(), fonte)
        return fonte, itens, 'ok' if itens else 'sem itens'
    except Exception as e:
        return fonte, [], '%s: %s' % (type(e).__name__, str(e)[:80])


def juntar(resultados, limite=40):
    vistos, todos = set(), []
    for _, itens, _ in resultados:
        for i in itens:
            chave = re.sub(r'\W+', '', i['titulo'].lower())[:60]
            if chave and chave not in vistos:
                vistos.add(chave)
                todos.append(i)
    todos.sort(key=lambda i: i['publicado'], reverse=True)
    return todos[:limite]


def coletar():
    with ThreadPoolExecutor(max_workers=len(FEEDS)) as ex:
        resultados = list(ex.map(lambda f: baixar(*f), FEEDS))
    return {
        'ok': True, 'coletado_em': datetime.now(timezone.utc).isoformat(),
        'fontes': [{'fonte': f, 'itens': len(i), 'estado': e} for f, i, e in resultados],
        'noticias': juntar(resultados),
    }


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        dados = json.dumps(coletar(), ensure_ascii=False).encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'public, s-maxage=60')
        self.send_header('Content-Length', str(len(dados)))
        self.end_headers()
        self.wfile.write(dados)
