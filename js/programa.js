// Radar X — página do programa. Mostra o que o painel decide: fundo, pessoa recortada
// (vinda da câmera do iPhone) e os gráficos. Não tem controles próprios: tudo vem do
// estado da sala, lido do Supabase e atualizado em tempo real pelo canal.
import { lerSala, conectarComoPrograma, criarCanal, tipoDeSinal } from './sinal.js';
import { Tocador } from './musica.js';
import { PADRAO, completar, clonar, lerEstado, lerMidia, porcentagens, tempoRelativo, MIDIAS } from './estado.js';

const CFG = window.RADARX || {};
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const LARG = 1080; let ALT = 1920;   // a altura acompanha o formato da janela (9:16 até telas mais compridas)
const limitar = (v, a, b) => Math.min(b, Math.max(a, v));
const PREVIA = params.get('previa') === '1';        // miniatura dentro do painel: sem câmera
const nMedir = +params.get('medir') || 0;
const SEG_MEDIR = nMedir === 1 ? 60 : nMedir >= 5 ? Math.min(600, nMedir) : 0;
const sala = lerSala();
let E = clonar(PADRAO);
let estadoVideo = 'aguardando', textoResultado = '';
if (PREVIA) document.body.classList.add('previa');

// ---------------- Palco: escala para caber na janela ----------------
const palco = $('palco');
function escalar() {
  const nova = PREVIA ? 1920 : Math.round(limitar(LARG * innerHeight / Math.max(1, innerWidth), 1920, 2400) / 2) * 2;
  if (nova !== ALT || !palco.style.height) {
    ALT = nova; palco.style.height = ALT + 'px';
    const t = $('pessoa'); t.height = ALT; t.style.height = ALT + 'px';
    if (typeof gl !== 'undefined' && gl && prog) { gl.viewport(0, 0, LARG, ALT); gl.uniform2f(uni.uPalco, LARG, ALT); }
    if (typeof sujo !== 'undefined') { sujo = true; desenharEstado(); }
  }
  const s = Math.min(innerWidth / LARG, innerHeight / ALT);
  palco.style.transform = `translate(${(innerWidth - LARG * s) / 2}px, ${(innerHeight - ALT * s) / 2}px) scale(${s})`;
}
addEventListener('resize', escalar);

// ---------------- Gráficos: desenhar o estado ----------------
const G = $('graficos');
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function texto(id, v) { const el = $(id); if (el.textContent !== String(v ?? '')) el.textContent = v ?? ''; }
function caber(el, max, min) {            // reduz a letra até o texto caber na largura
  let px = max; el.style.fontSize = px + 'px';
  const larg = el.parentElement.clientWidth - parseFloat(getComputedStyle(el.parentElement).paddingLeft) - parseFloat(getComputedStyle(el.parentElement).paddingRight);
  while (el.scrollWidth > larg + 1 && px > min) { px -= 1; el.style.fontSize = px + 'px'; }
}
let tickerAtual = '', enqueteAtual = '';
// Foto do tweet: mostra a imagem inteira. Deitada ocupa a largura do cartão; em pé vai ao lado do texto.
let imgForma = '', imgRuim = '';
function ajustarImagem() {
  const im = $('twImagem'); if (!im.naturalWidth || !im.getAttribute('src')) return;
  const retrato = im.naturalHeight > im.naturalWidth * 1.15, forma = retrato ? 'retrato' : 'paisagem';
  if (forma !== imgForma) { imgForma = forma; desenharEstado(); return; }
  const corpo = im.parentElement, cs = getComputedStyle(corpo);
  const larg = corpo.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const folga = E.mostra.tarja ? 0 : 150;                       // sem a tarja sobra altura para uma foto maior
  const maxL = retrato ? Math.min(340, larg * 0.46) : larg, maxA = (retrato ? 400 : 345) + folga;
  const s = Math.min(maxL / im.naturalWidth, maxA / im.naturalHeight);
  const w = Math.round(im.naturalWidth * s) + 'px', h = Math.round(im.naturalHeight * s) + 'px';
  if (im.style.width !== w || im.style.height !== h) { im.style.width = w; im.style.height = h; sujo = true; }
}
$('twImagem').addEventListener('load', ajustarImagem);
$('twImagem').addEventListener('error', () => { imgRuim = $('twImagem').getAttribute('src') || ''; desenharEstado(); });
function iniciais(nome) { return String(nome || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0] || '').join('').toUpperCase(); }

function desenharEstado() {
  const e = E, m = e.mostra;
  const baixo = m.tweet || m.tarja || m.ticker || m.rodape;
  let imgTweet = e.tweet.imagemUrl || midiaUrl.tweet_imagem || ''; if (imgTweet && imgTweet === imgRuim) imgTweet = '';   // foto que não abriu: cartão sem foto
  const avTweet = e.tweet.avatarUrl || midiaUrl.tweet_avatar || '';
  const pedida = ['simples', 'animado', 'png', 'nenhuma'].includes(e.estilo.marca) ? e.estilo.marca : 'simples';
  const tipoMarca = pedida === 'png' && !midiaUrl.marca ? 'simples' : pedida;   // PNG ainda não enviado: mostra o radar simples
  G.style.setProperty('--mt', limitar(+e.estilo.marcaTam || 1, 0.7, 1.4));
  // margens de segurança: os gráficos encolhem um pouco e ficam dentro da área que o TikTok não cobre
  const tl = e.tela, lat = limitar(+tl.lat || 0, 0, 120), topo = limitar(+tl.topo || 0, 0, 500), base = limitar(+tl.base || 0, 0, 400), fator = (LARG - 2 * lat) / LARG;
  G.style.top = topo + 'px'; G.style.bottom = 'auto'; G.style.height = Math.round((ALT - topo - base) / fator) + 'px';
  G.style.transformOrigin = '0 0'; G.style.transform = `translateX(${lat}px) scale(${fator})`;
  G.className = [`cab-${e.estilo.cabecalho}`, `enq-${e.estilo.enquete}`, `tw-${e.estilo.tweet}`, `tj-${e.estilo.tarja}`, `rod-${e.estilo.rodape}`,
    m.tarja ? '' : 'sem-tarja', m.rodape ? '' : 'sem-rodape', m.noticia && m.rodape ? 'com-noticia' : '', baixo ? '' : 'sem-base',
    m.autor === false ? 'tw-anonimo' : '', imgTweet ? 'com-imagem' : '', imgTweet && imgForma === 'retrato' ? 'img-retrato' : '', `mc-${tipoMarca}`, String(e.nome.sub || '').trim() ? '' : 'sem-sub',
    m.aovivo || (m.espectadores && String(e.publico || '').trim()) ? '' : 'sem-selos'].filter(Boolean).join(' ');
  G.querySelectorAll('[data-el]').forEach((el) => {
    const mostrar = !!m[el.dataset.el] && !(el.dataset.el === 'espectadores' && !String(e.publico || '').trim()) && !(el.dataset.el === 'assuntos' && !e.assuntos.itens.length);
    if (el.classList.contains('oculto') === mostrar) el.classList.toggle('oculto', !mostrar);
  });
  // cabeçalho
  texto('nome1', e.nome.l1); texto('nome2', e.nome.l2); texto('lema', e.nome.lema);
  texto('nomeSub', e.nome.sub); texto('nomeSub2', e.nome.sub); texto('publico', e.publico);
  // enquete
  const { total, pct } = porcentagens(e.enquete.opcoes);
  const assin = JSON.stringify([e.enquete.opcoes.map((o) => o.t), pct]);
  if (assin !== enqueteAtual) {
    enqueteAtual = assin;
    const cx = $('enqOpcoes');
    if (cx.children.length !== e.enquete.opcoes.length) {
      cx.innerHTML = e.enquete.opcoes.map(() => '<div class="enq-opcao"><div class="enq-trilho"><i></i><span></span></div><b></b></div>').join('');
    }
    e.enquete.opcoes.forEach((o, i) => {
      const linha = cx.children[i];
      linha.querySelector('.enq-trilho').style.setProperty('--p', pct[i] + '%');
      linha.querySelector('span').textContent = o.t; linha.querySelector('b').textContent = pct[i] + '%';
    });
  }
  texto('enqPergunta', e.enquete.pergunta);
  texto('enqTotal', e.enquete.total ? `${total.toLocaleString('pt-BR')} ${total === 1 ? 'voto' : 'votos'}${e.enquete.aberta ? '' : ' · encerrada'}` : (e.enquete.aberta ? '' : 'Encerrada'));
  $('enquete').style.top = limitar(+e.enquete.y || 200, 150, 900) + 'px';
  // assuntos do momento
  texto('asTitulo', e.assuntos.titulo);
  const SETA = { sobe: '▲', desce: '▼', igual: '=', novo: 'NOVO' };
  const asHtml = e.assuntos.itens.slice(0, 8).map((a, i) => `<li><b>${i + 1}</b><span>${esc(a.nome)}</span><i class="${SETA[a.tipo] ? a.tipo : 'igual'}">${SETA[a.tipo] || '='}</i></li>`).join('');
  if ($('asLista').innerHTML !== asHtml) $('asLista').innerHTML = asHtml;
  $('assuntos').style.top = limitar(+e.assuntos.y || 560, 180, 1200) + 'px';
  // tweet
  const t = e.tweet;
  texto('twAba', t.aba); texto('twMinuto', t.minuto); texto('twMinutoTexto', t.minutoTexto);
  texto('twNome', t.nome); texto('twUsuario', [t.usuario, t.criado ? tempoRelativo(t.criado) : t.tempo].filter(Boolean).join(' · '));
  $('twSelo').style.display = t.verificado ? '' : 'none';
  texto('twTexto', t.texto); texto('twRespostas', t.respostas); texto('twReposts', t.reposts); texto('twCurtidas', t.curtidas);
  const im = $('twImagem');
  if ((im.getAttribute('src') || '') !== imgTweet) { imgForma = ''; im.style.width = im.style.height = ''; G.classList.remove('img-retrato'); if (imgTweet) im.src = imgTweet; else im.removeAttribute('src'); }
  const n = String(t.texto || '').length, menos = imgTweet ? 3 : 0;
  $('twTexto').style.fontSize = ((n <= 120 ? 33 : n <= 190 ? 29.5 : n <= 250 ? 26.5 : 24) - menos) + 'px';
  if (imgTweet) ajustarImagem();
  const av = $('twAvatar');
  av.style.backgroundImage = avTweet ? `url("${avTweet}")` : '';
  texto('twAvatar', avTweet ? '' : iniciais(t.nome));
  // tarja
  texto('tarjaAba', e.tarja.aba); texto('tarjaTitulo', e.tarja.titulo); texto('tarjaSub', e.tarja.sub); texto('tarjaSub2', e.tarja.sub);
  if (m.tarja) caber($('tarjaTitulo'), e.estilo.tarja === 'faixa' ? 52 : 55, 28);
  // ticker
  texto('tkRotulo', e.ticker.rotulo);
  const itens = e.ticker.itens.filter((x) => String(x).trim());
  const tk = JSON.stringify(itens);
  if (tk !== tickerAtual) {
    tickerAtual = tk;
    const html = itens.map((x) => `<span>${esc(x)}</span>`).join('');
    const fita = $('fita'); fita.innerHTML = html + html;
    requestAnimationFrame(() => { fita.style.animationDuration = Math.max(10, fita.scrollWidth / 2 / 105) + 's'; });
  }
  // notícia e lema
  texto('ntRotulo', e.noticia.rotulo); texto('ntTitulo', e.noticia.titulo); texto('ntFonte', e.noticia.fonte);
  const palavras = String(e.nome.lema || '').trim().split(/\s+/);
  const fim = palavras.length > 2 ? palavras.splice(-2).join(' ') : '';
  const lemaHtml = esc(palavras.join(' ')) + (fim ? ` <b>${esc(fim)}</b>` : '');
  if ($('rodLema').innerHTML !== lemaHtml) $('rodLema').innerHTML = lemaHtml;
  $('medidor').classList.toggle('oculto', !(e.medidor || SEG_MEDIR) || PREVIA || (estadoVideo !== 'connected' && !textoResultado));
  sujo = true;
}

// ---------------- Mídias (fundo, imagens, marca): buscadas quando a versão muda ----------------
const midiaVersao = {}, midiaUrl = {};
async function atualizarMidias() {
  for (const nome of MIDIAS) {
    const v = +E.midias[nome] || 0;
    if (midiaVersao[nome] === v) continue;
    midiaVersao[nome] = v;
    let dados = null;
    if (v) { try { dados = await lerMidia(sala, nome); } catch (e) { midiaVersao[nome] = -1; } }
    midiaUrl[nome] = dados || '';
    aplicarMidia(nome);
  }
}
function aplicarMidia(nome) {
  const u = midiaUrl[nome];
  if (nome === 'fundo') $('fundo').style.backgroundImage = u ? `url(${u})` : '';
  else if (nome === 'noticia_imagem') { if (u) $('ntImagem').src = u; else $('ntImagem').removeAttribute('src'); }
  else if (nome === 'marca') document.querySelectorAll('.cab-marca img').forEach((i) => { if (u) i.src = u; else i.removeAttribute('src'); });
  desenharEstado();
}
// ---------------- Música e vinhetas (geradas aqui mesmo; o LIVE Studio capta o som desta página) ----------------
// A prévia do painel também precisa reproduzir música e vinhetas no computador.
const tocador = new Tocador(() => { if (!PREVIA) avisarPainel(); });
function sincronizarMusica() {
  if (!tocador) return;
  const mu = E.musica;
  tocador.volume(mu.volume); tocador.volumeVinheta(mu.vinheta);
  if (mu.tocando && !mu.aqui) tocador.tocar(mu.faixa, mu.suave !== false);
  else if (tocador.estado !== 'parada') tocador.parar(mu.suave !== false);
}
function receberEstado(novo) {
  const antes = E.camera.recorte, qAntes = E.camera.qualidade;
  E = completar(novo);
  desenharEstado(); atualizarMidias(); sincronizarMusica();
  if (E.camera.qualidade !== qAntes) pedirQualidade();
  if (E.camera.recorte !== antes) { pedirFormato(); if (E.camera.recorte === 'notebook') prepararRecorteLocal(); }
}

// ---------------- Espera: QR code para o iPhone ----------------
const linkCamera = new URL('camera.html', location.href);
linkCamera.search = '?sala=' + sala + (params.get('sinal') === 'local' ? '&sinal=local' : '');
$('linkCamera').textContent = linkCamera.href;
try { const q = window.qrcode(0, 'M'); q.addData(linkCamera.href); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); } catch (e) {}
if (PREVIA) $('espera').classList.add('oculto');
if (!sala) $('avisoSinal').textContent = 'Este endereço está sem o código da sala. Abra o programa pelo link do painel.';
else if (tipoDeSinal() === 'local') $('avisoSinal').textContent = 'Modo local: abra a câmera neste mesmo navegador.';

// ---------------- WebGL: pessoa recortada ----------------
const tela = $('pessoa');
// A prévia embutida também recebe o vídeo da câmera; PREVIA só altera a apresentação visual.
const gl = tela.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
let prog = null, uni = {}, textura = null, temQuadro = false;
function iniciarGL() {
  if (!gl) return false;
  const vs = `attribute vec2 p; uniform vec4 uRet; uniform vec2 uPalco; varying vec2 vUv;
    void main(){ vUv = p; vec2 px = uRet.xy + p * uRet.zw; vec2 c = px / uPalco * 2.0 - 1.0; gl_Position = vec4(c.x, -c.y, 0.0, 1.0); }`;
  const fs = `precision mediump float; uniform sampler2D uTex; uniform int uModo; uniform vec2 uBorda; uniform vec2 uTexel; uniform vec4 uAj; varying vec2 vUv;
    // uAj = nitidez, brilho, contraste, saturação. lim = até onde a cor vai na textura (não invade a máscara).
    vec3 tratar(vec2 uv, float lim){
      vec3 c = texture2D(uTex, uv).rgb;
      if (uAj.x > 0.001) {
        vec3 v = texture2D(uTex, vec2(min(uv.x + uTexel.x, lim), uv.y)).rgb + texture2D(uTex, vec2(max(uv.x - uTexel.x, 0.0), uv.y)).rgb
               + texture2D(uTex, vec2(uv.x, min(uv.y + uTexel.y, 1.0))).rgb + texture2D(uTex, vec2(uv.x, max(uv.y - uTexel.y, 0.0))).rgb;
        c = clamp(c + (c * 4.0 - v) * uAj.x, 0.0, 1.0);
      }
      c = (c - 0.5) * uAj.z + 0.5 + uAj.y;
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      return clamp(mix(vec3(l), c, uAj.w), 0.0, 1.0);
    }
    void main(){
      if (uModo == 0) {            // empacotado: cor à esquerda, máscara à direita (meia resolução)
        vec2 cuv = vec2(min(vUv.x * 0.6666667, 0.6666667 - uTexel.x * 1.5), vUv.y);
        vec2 muv = vec2(clamp(0.6666667 + vUv.x * 0.3333333, 0.6666667 + uTexel.x * 2.0, 1.0 - uTexel.x), min(vUv.y * 0.5, 0.5 - uTexel.y * 2.0));
        float a = smoothstep(uBorda.x, uBorda.y, texture2D(uTex, muv).g);
        gl_FragColor = vec4(tratar(cuv, 0.6666667 - uTexel.x * 1.5) * a, a);
      } else if (uModo == 2) {     // pano verde
        vec3 c = texture2D(uTex, vUv).rgb; float m = max(c.r, c.b);
        float a = 1.0 - smoothstep(uBorda.x * 0.5, uBorda.y * 0.5, c.g - m);
        vec3 t = tratar(vUv, 1.0); t.g = min(t.g, max(t.r, t.b) + 0.03);
        gl_FragColor = vec4(t * a, a);
      } else {                     // sem recorte
        gl_FragColor = vec4(tratar(vUv, 1.0), 1.0);
      }
    }`;
  const comp = (tipo, src) => { const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  prog = gl.createProgram(); gl.attachShader(prog, comp(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, comp(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  for (const n of ['uRet', 'uPalco', 'uTex', 'uModo', 'uBorda', 'uTexel', 'uAj']) uni[n] = gl.getUniformLocation(prog, n);
  textura = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, textura);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform2f(uni.uPalco, LARG, ALT); gl.uniform1i(uni.uTex, 0);
  gl.viewport(0, 0, LARG, ALT); gl.clearColor(0, 0, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return true;
}

// ---------------- Vídeo recebido ----------------
const vid = $('vid');
let conexao = null, estCamera = null, caixa = null, caixaEm = 0;
let formatoRecebido = 'empacotado', formatoPendente = null, pendenteEm = 0, dimNoPedido = '';
let emp = null, recorteLocal = 'nao';   // recorte no notebook: nao | carregando | pronto | erro
let fonteW = 0, fonteH = 0, modoShader = 1, proporcao = 16 / 9;
let quadrosVideo = 0, sujo = false;

async function prepararRecorteLocal() {
  if (recorteLocal !== 'nao' || PREVIA) return;
  recorteLocal = 'carregando';
  try {
    const m = await import('./recorte.js');
    emp = new m.Empacotador({ larguraMax: 720, alturaMax: 1280 });
    emp.recorte = await m.criarRecorte('auto');
    recorteLocal = 'pronto';
  } catch (e) { recorteLocal = 'erro'; console.warn('recorte local', e); }
}

const temRVFC = 'requestVideoFrameCallback' in HTMLVideoElement.prototype;
function agendarQuadro() { if (temRVFC) vid.requestVideoFrameCallback(aoQuadro); else setTimeout(aoQuadro, 33); }
function aoQuadro() {
  const vw = vid.videoWidth, vh = vid.videoHeight;
  if (!temRVFC && (vid.readyState < 2 || !vw)) { agendarQuadro(); return; }
  quadrosVideo++;
  if (formatoPendente && (vw + 'x' + vh !== dimNoPedido || performance.now() - pendenteEm > 1500)) { formatoRecebido = formatoPendente; formatoPendente = null; }
  if (vw && vh && gl && prog) {
    const rc = E.camera.recorte;
    let fonte = vid; fonteW = vw; fonteH = vh; modoShader = 1;
    if (formatoRecebido === 'empacotado') { modoShader = 0; proporcao = vh / (vw * 2 / 3); }
    else if (rc === 'notebook' && recorteLocal === 'pronto' && emp.quadro(vid, vw, vh)) {
      fonte = emp.tela; fonteW = emp.tela.width; fonteH = emp.tela.height; modoShader = 0; proporcao = emp.ch / emp.cw;
      if (emp.caixa) { caixa = emp.caixa; caixaEm = performance.now(); }
    } else { modoShader = rc === 'verde' ? 2 : 1; proporcao = vh / vw; }
    try {
      gl.bindTexture(gl.TEXTURE_2D, textura);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fonte);
      temQuadro = true; sujo = true;
    } catch (e) { /* quadro ainda não disponível */ }
  }
  agendarQuadro();
}

// ---------------- Enquadramento ----------------
const ret = { x: 0, y: 0, w: LARG, h: ALT };      // onde a pessoa está sendo desenhada
let alvo = { x: 0, y: 0, w: LARG, h: ALT };
function calcularAlvo() {
  const c = E.camera;
  const temCaixa = caixa && performance.now() - caixaEm < 2500 && modoShader === 0;
  if (c.auto && temCaixa) {
    const bw = Math.max(0.15, caixa.x1 - caixa.x0);
    let w = limitar(c.tamanho * LARG / bw, LARG * 0.6, LARG * 2.6);
    let h = w * proporcao;
    const yTopo = c.topo * 1920 + limitar(+E.tela.topo || 0, 0, 500) * 0.85;
    const m = E.mostra;                             // a base da imagem tem de ficar atrás dos gráficos (ou no fim da tela)
    const fundoMin = m.tweet || m.tarja || m.ticker || m.rodape ? ALT - limitar(+E.tela.base || 0, 0, 400) - 730 : ALT;
    if (yTopo - caixa.y0 * h + h < fundoMin) { h = (fundoMin - yTopo) / (1 - caixa.y0); w = h / proporcao; }
    return { w, h, x: LARG / 2 + c.horiz * LARG - ((caixa.x0 + caixa.x1) / 2) * w, y: yTopo - caixa.y0 * h };
  }
  // Manual: "tamanho" vira zoom do quadro inteiro; 0,9 = quadro cheio na largura.
  const w = LARG * (c.tamanho / 0.9), h = w * proporcao;
  return { w, h, x: (LARG - w) / 2 + c.horiz * LARG, y: (c.topo - 0.085) * 1920 + limitar(+E.tela.topo || 0, 0, 500) * 0.85 };
}
function atualizarEnquadramento(dt) {
  if (!E.camera.travado) {
    const n = calcularAlvo();
    const mudou = Math.abs(n.w - alvo.w) / alvo.w > 0.06 || Math.abs(n.x - alvo.x) > LARG * 0.025 || Math.abs(n.y - alvo.y) > ALT * 0.015 || !(E.camera.auto && caixa);
    if (mudou) alvo = n;
  }
  const k = 1 - Math.exp(-dt / 0.6);
  let moveu = false;
  for (const c of ['x', 'y', 'w', 'h']) { const d = alvo[c] - ret[c]; if (Math.abs(d) > 0.3) { ret[c] += d * k; moveu = true; } }
  if (moveu) sujo = true;
}
function desenhar() {
  if (!gl || !prog) return;
  gl.clear(gl.COLOR_BUFFER_BIT);
  if (!temQuadro) return;
  gl.uniform4f(uni.uRet, ret.x, ret.y, ret.w, ret.h);
  gl.uniform1i(uni.uModo, modoShader);
  gl.uniform2f(uni.uBorda, 0.5 - E.camera.borda, 0.5 + E.camera.borda);
  gl.uniform2f(uni.uTexel, 1 / Math.max(1, fonteW), 1 / Math.max(1, fonteH));
  const cm = E.camera;
  gl.uniform4f(uni.uAj, limitar(+cm.nitidez || 0, 0, 1), limitar(+cm.brilho || 0, -0.3, 0.3), limitar(+cm.contraste || 1, 0.6, 1.6), limitar(cm.saturacao === 0 ? 0 : +cm.saturacao || 1, 0, 2));
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

// ---------------- Laço da página, medidor e aviso de estado ao painel ----------------
let ultimo = performance.now(), quadrosPagina = 0, piorQuadro = 0, segundo = performance.now();
let rtc = { fps: 0, w: 0, h: 0, codec: '', dec: '', hw: null, descartados: 0, perdidos: 0, atraso: 0, msDec: 0 };
let antes = null, medicao = null, canal = null, ultimoFps = { pagina: 0, video: 0 }, segundos = 0;
function laco(agora) {
  const dt = Math.min(0.25, (agora - ultimo) / 1000); ultimo = agora;
  quadrosPagina++; if (dt * 1000 > piorQuadro) piorQuadro = dt * 1000;
  atualizarEnquadramento(dt);
  if (sujo) { desenhar(); sujo = false; }
  if (agora - segundo >= 1000) { porSegundo((agora - segundo) / 1000); segundo = agora; }
  requestAnimationFrame(laco);
}
async function lerRTC() {
  if (!conexao) return;
  const st = await conexao.estatisticas(); if (!st) return;
  let rep = null; const codecs = {};
  st.forEach((r) => { if (r.type === 'inbound-rtp' && r.kind === 'video') rep = r; if (r.type === 'codec') codecs[r.id] = r.mimeType; });
  if (!rep) return;
  const a = antes || rep;
  const dq = (rep.framesDecoded || 0) - (a.framesDecoded || 0);
  rtc = {
    fps: Math.round(rep.framesPerSecond || 0), w: rep.frameWidth || 0, h: rep.frameHeight || 0,
    codec: (codecs[rep.codecId] || '').replace('video/', ''), dec: rep.decoderImplementation || '', hw: rep.powerEfficientDecoder,
    descartados: (rep.framesDropped || 0) - (a.framesDropped || 0), perdidos: rep.packetsLost || 0,
    atraso: rep.jitterBufferEmittedCount ? Math.round(1000 * ((rep.jitterBufferDelay || 0) - (a.jitterBufferDelay || 0)) / Math.max(1, (rep.jitterBufferEmittedCount || 0) - (a.jitterBufferEmittedCount || 0))) : 0,
    msDec: dq > 0 ? 1000 * ((rep.totalDecodeTime || 0) - (a.totalDecodeTime || 0)) / dq : 0,
  };
  antes = rep;
}
const NOMES = { iphone: 'no iPhone', notebook: 'no notebook', verde: 'pano verde', bruto: 'sem recorte' };
function avisarPainel() {
  if (!canal || PREVIA) return;
  canal.enviar({ t: 'status', de: 'programa', video: estadoVideo, fpsPagina: ultimoFps.pagina, fpsVideo: ultimoFps.video,
    iphone: estCamera ? { fps: estCamera.fps, ms: estCamera.ms, motor: estCamera.motor, recorte: estCamera.recorte, w: estCamera.w, h: estCamera.h } : null, versao: CFG.versao,
    musica: tocador ? { estado: tocador.estado, faixa: tocador.faixa } : null });
}
function porSegundo(seg) {
  const fpsPagina = Math.round(quadrosPagina / seg), fpsVideo = Math.round(quadrosVideo / seg), pior = Math.round(piorQuadro);
  quadrosPagina = 0; quadrosVideo = 0; piorQuadro = 0; ultimoFps = { pagina: fpsPagina, video: fpsVideo };
  lerRTC(); avisarPainel();
  if (++segundos % 30 === 0 && E.tweet.criado) desenharEstado();   // atualiza o "há quanto tempo" do tweet
  const rcSel = E.camera.recorte;
  const L = [`RADAR X · sala ${sala.slice(0, 4)}…`];
  L.push(`Página: ${fpsPagina} quadros/s · pior quadro ${pior} ms`);
  if (estadoVideo !== 'connected') L.push(`Câmera: ${estadoVideo === 'aguardando' ? 'aguardando conexão' : estadoVideo}`);
  else {
    L.push(`Vídeo: ${fpsVideo} quadros/s · ${rtc.w}×${rtc.h} · ${rtc.codec || '?'}`);
    L.push(`Decodificador: ${rtc.dec || '?'}${rtc.hw === true ? ' (hardware)' : rtc.hw === false ? ' (software)' : ''} · ${rtc.msDec.toFixed(1)} ms/quadro`);
    L.push(`Rede: atraso ${rtc.atraso} ms · descartados ${rtc.descartados}/s · perdidos ${rtc.perdidos}`);
    if (estCamera) L.push(`iPhone: ${estCamera.fps} quadros/s` + (estCamera.formato === 'empacotado' ? ` · recorte ${estCamera.recorte ? estCamera.ms + ' ms (' + estCamera.motor + ')' : 'carregando'}` + (estCamera.pular > 1 ? ` · 1 a cada ${estCamera.pular}` : '') : ' · sem recorte'));
  }
  let rc = `Recorte: ${NOMES[rcSel]}`;
  if (rcSel === 'iphone' && formatoRecebido === 'bruto' && estadoVideo === 'connected') rc += ' — o iPhone enviou SEM recorte';
  if (rcSel === 'notebook') rc += recorteLocal === 'pronto' ? ` · ${emp.msRecorte.toFixed(0)} ms (${emp.recorte.motor})` : ` · ${recorteLocal}`;
  L.push(rc);
  if (medicao) {
    medicao.amostras.push({ fpsPagina, fpsVideo, pior, msDec: rtc.msDec, desc: rtc.descartados, msIphone: estCamera ? estCamera.ms : 0, fpsIphone: estCamera ? estCamera.fps : 0 });
    const falta = medicao.duracao - medicao.amostras.length;
    if (falta > 0) L.push(`MEDINDO… faltam ${falta} s`); else concluirMedicao();
  }
  if (textoResultado && !medicao) L.push('', textoResultado);
  $('medidor').textContent = L.join('\n');
}
function iniciarMedicao(duracao) { medicao = { duracao, amostras: [] }; textoResultado = ''; }
function concluirMedicao() {
  const a = medicao.amostras; medicao = null;
  const media = (f) => a.reduce((s, x) => s + f(x), 0) / a.length;
  const min = (f) => Math.min(...a.map(f)), max = (f) => Math.max(...a.map(f));
  const mp = media((x) => x.fpsPagina), mv = media((x) => x.fpsVideo), fi = media((x) => x.fpsIphone);
  const veredito = mv >= 27 && mp >= 27 ? 'BOM: o notebook acompanha.' : mv >= 20 && mp >= 20 ? 'ACEITÁVEL: dá para usar, com alguma perda de fluidez.' : 'PESADO: o notebook não acompanha nesta configuração.';
  textoResultado = [
    `RESULTADO (${a.length} s) · recorte ${NOMES[E.camera.recorte]}`,
    `Página: média ${mp.toFixed(1)} q/s · mínimo ${min((x) => x.fpsPagina)} · pior quadro ${max((x) => x.pior)} ms`,
    `Vídeo: média ${mv.toFixed(1)} q/s · mínimo ${min((x) => x.fpsVideo)} · ${rtc.w}×${rtc.h} ${rtc.codec}`,
    `Decodificador: ${rtc.dec}${rtc.hw === true ? ' (hardware)' : rtc.hw === false ? ' (software)' : ''} · ${media((x) => x.msDec).toFixed(1)} ms/quadro · descartados ${a.reduce((s, x) => s + x.desc, 0)}`,
    `iPhone: média ${fi.toFixed(1)} q/s · recorte ${media((x) => x.msIphone).toFixed(1)} ms`,
    veredito,
    fi > 0 && fi < 24 ? `Atenção: o iPhone enviou só ${fi.toFixed(0)} q/s — o limite pode estar no iPhone ou na rede, não no notebook.` : '',
  ].filter(Boolean).join('\n');
  if (canal) canal.enviar({ t: 'medicao', texto: textoResultado });
  desenharEstado();
}

// ---------------- Conexões ----------------
function pedirFormato() { if (conexao) conexao.enviar({ t: 'modo', v: E.camera.recorte === 'iphone' ? 'empacotado' : 'bruto' }); }
function pedirQualidade() { if (conexao) conexao.enviar({ t: 'qualidade', v: E.camera.qualidade === 'alta' ? 'alta' : 'padrao' }); }
function conectarCamera() {
  conexao = conectarComoPrograma({
    sala,
    aoFluxo: (fluxo) => { if (vid.srcObject !== fluxo) { vid.srcObject = fluxo; vid.play().catch(() => {}); } },
    aoEstado: (qual, v) => {
      if (qual === 'video') {
        estadoVideo = v; antes = null;
        $('espera').classList.toggle('oculto', v === 'connected');
        if (v === 'connected' && SEG_MEDIR && !medicao && !textoResultado) setTimeout(() => iniciarMedicao(SEG_MEDIR), 6000);
        desenharEstado(); avisarPainel();
      } else if (qual === 'dados' && v === 'aberto') { pedirFormato(); pedirQualidade(); }
      else if (qual === 'sinal') {
        if (v === 'aberto') { if (tipoDeSinal() !== 'local') $('avisoSinal').textContent = ''; }
        else { estadoVideo = 'sem sinalização (' + v + ')'; $('avisoSinal').textContent = 'Sem conexão com o canal de sinalização (' + v.replace('fechado:', '') + '). Confira a internet deste computador.'; }
      } else if (qual === 'erro') estadoVideo = 'erro: ' + v;
    },
    aoMensagem: (m) => {
      if (m.t === 'cx') { caixa = m; caixaEm = performance.now(); }
      else if (m.t === 'est') estCamera = m;
      else if (m.t === 'formato') { formatoPendente = m.v; pendenteEm = performance.now(); dimNoPedido = vid.videoWidth + 'x' + vid.videoHeight; if (!temQuadro) { formatoRecebido = m.v; formatoPendente = null; } }
    },
  });
}
async function buscarEstado() {
  try { const r = await lerEstado(sala); if (r && r.estado) receberEstado(r.estado); } catch (e) { console.warn('estado', e); }
}

// ---------------- Partida ----------------
escalar(); desenharEstado();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(desenharEstado);
if (sala) {
  buscarEstado();
  canal = criarCanal(sala, (m) => {
    if (!m || !m.t) return;
    if (m.t === 'estado' && m.e) receberEstado(m.e);
    else if (m.t === 'ping') avisarPainel();
    else if (m.t === 'som') { vid.muted = !m.v; vid.play().catch(() => {}); }
    else if (m.t === 'vinheta' && tocador && !E.musica.aqui) tocador.vinheta(m.id);
    else if (m.t === 'medir' && !PREVIA) iniciarMedicao(limitar(+m.s || 60, 5, 600));
  }, (st) => { if (st === 'aberto') buscarEstado(); });
  // Tanto a página Programa quanto a prévia do painel recebem a câmera pela mesma sala.
  try { if (!iniciarGL()) throw new Error('WebGL indisponível'); } catch (e) { $('avisoSinal').textContent = 'Este navegador não iniciou o WebGL: ' + (e.message || e); }
  agendarQuadro();
  conectarCamera();
}
addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'f') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); }
});
requestAnimationFrame(laco);
