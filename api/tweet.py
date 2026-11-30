"""Radar X — lê um tweet a partir do link colado no painel.

GET /api/tweet?url=https://x.com/usuario/status/123
Usa os dados públicos do embed do X (não é a API oficial) e, se falharem, o oEmbed
oficial, que devolve só texto e autor. Só aceita links de tweet: o endereço buscado
é montado a partir do número do tweet, nunca do texto recebido.
"""
from http.server import BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs, quote
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import html
import json
import math
import re

UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36'
DIGITOS = '0123456789abcdefghijklmnopqrstuvwxyz'


def id_do_link(link):
    m = re.search(r'(?:twitter\.com|x\.com)/[^/?#]+/status(?:es)?/(\d{1,25})', link or '')
    if m:
        return m.group(1)
    m = re.fullmatch(r'\s*(\d{5,25})\s*', link or '')
    return m.group(1) if m else None


def _base36(x):
    inteiro = int(x)
    fracao = x - inteiro
    s = ''
    while inteiro:
        s = DIGITOS[inteiro % 36] + s
        inteiro //= 36
    s = s or '0'
    f = ''
    for _ in range(11):
        fracao *= 36
        d = int(fracao)
        f += DIGITOS[d]
        fracao -= d
        if fracao <= 0:
            break
    return s + '.' + f


def token(id_):
    return re.sub(r'(0+|\.)', '', _base36((int(id_) / 1e15) * math.pi))


def baixar(url, limite=8):
    req = Request(url, headers={'User-Agent': UA, 'Accept': 'application/json'})
    with urlopen(req, timeout=limite) as r:
        return json.loads(r.read().decode('utf-8', 'replace'))


def compacto(n):
    try:
        n = int(n)
    except (TypeError, ValueError):
        return ''
    if n < 1000:
        return str(n)
    if n < 1000000:
        v, s = n / 1000, ' mil'
    else:
        v, s = n / 1000000, ' mi'
    t = ('%.1f' % v).rstrip('0').rstrip('.') if v < 100 else str(int(round(v)))
    return t.replace('.', ',') + s


def montar(d, link):
    u = d.get('user') or {}
    texto = d.get('text') or ''
    faixa = d.get('display_text_range')
    if isinstance(faixa, list) and len(faixa) == 2:
        texto = texto[faixa[0]:faixa[1]]
    for e in (d.get('entities') or {}).get('urls') or []:
        if e.get('url'):
            texto = texto.replace(e['url'], e.get('display_url') or e.get('expanded_url') or e['url'])
    texto = html.unescape(texto).strip()
    imagem, video = '', False
    midias = d.get('mediaDetails') or []
    if midias:
        imagem = midias[0].get('media_url_https') or ''
        video = midias[0].get('type') in ('video', 'animated_gif')
    if not imagem and d.get('photos'):
        imagem = d['photos'][0].get('url') or ''
    if not imagem and isinstance(d.get('video'), dict):
        imagem, video = d['video'].get('poster') or '', True
    avatar = (u.get('profile_image_url_https') or '').replace('_normal.', '_400x400.')
    usuario = u.get('screen_name') or ''
    return {
        'id': d.get('id_str') or '', 'link': link,
        'nome': u.get('name') or '', 'usuario': '@' + usuario if usuario else '',
        'verificado': bool(u.get('is_blue_verified') or u.get('verified')),
        'avatar': avatar, 'texto': texto, 'criado': d.get('created_at') or '',
        'respostas': compacto(d.get('conversation_count')), 'reposts': compacto(d.get('retweet_count')),
        'curtidas': compacto(d.get('favorite_count')), 'imagem': imagem, 'video': video,
    }


def pelo_embed(id_):
    erro = ''
    for t in (token(id_), 'a'):
        try:
            d = baixar('https://cdn.syndication.twimg.com/tweet-result?id=%s&lang=pt&token=%s' % (id_, t))
            if d and d.get('__typename') != 'TweetTombstone' and (d.get('text') is not None):
                return d, ''
            erro = 'tweet indisponível (apagado, privado ou com restrição)'
        except HTTPError as e:
            erro = 'tweet não encontrado (apagado, privado ou link errado)' if e.code == 404 else 'o X respondeu HTTP %s' % e.code
        except Exception as e:  # rede, JSON etc.
            erro = 'embed falhou: %s' % type(e).__name__
    return None, erro


def pelo_oembed(link):
    d = baixar('https://publish.twitter.com/oembed?omit_script=1&dnt=1&lang=pt&url=' + quote(link, safe=''))
    m = re.search(r'<p[^>]*>(.*?)</p>', d.get('html') or '', re.S)
    texto = re.sub(r'<br\s*/?>', '\n', m.group(1)) if m else ''
    texto = html.unescape(re.sub(r'<[^>]+>', '', texto)).strip()
    usuario = (d.get('author_url') or '').rstrip('/').split('/')[-1]
    return {'id': '', 'link': link, 'nome': d.get('author_name') or '', 'usuario': '@' + usuario if usuario else '',
            'verificado': False, 'avatar': '', 'texto': texto, 'criado': '', 'respostas': '', 'reposts': '',
            'curtidas': '', 'imagem': '', 'video': False}


def buscar(link):
    id_ = id_do_link(link)
    if not id_:
        return 400, {'ok': False, 'erro': 'Cole o link de um tweet, como https://x.com/usuario/status/123.'}
    limpo = 'https://x.com/i/status/' + id_
    d, erro = pelo_embed(id_)
    if d:
        t = montar(d, limpo)
        if t['usuario']:
            t['link'] = 'https://x.com/%s/status/%s' % (t['usuario'][1:], id_)
        return 200, {'ok': True, 'fonte': 'embed', 'tweet': t}
    try:
        t = pelo_oembed('https://twitter.com/i/status/' + id_)
        if t['texto'] or t['nome']:
            return 200, {'ok': True, 'fonte': 'oembed', 'aviso': 'Só texto e autor: ' + erro, 'tweet': t}
    except Exception:
        pass
    return 502, {'ok': False, 'erro': 'Não consegui ler esse tweet: ' + (erro or 'sem resposta') + '.'}


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        q = parse_qs(urlparse(self.path).query)
        status, corpo = buscar((q.get('url') or [''])[0])
        dados = json.dumps(corpo, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'public, s-maxage=30' if status == 200 else 'no-store')
        self.send_header('Content-Length', str(len(dados)))
        self.end_headers()
        self.wfile.write(dados)
