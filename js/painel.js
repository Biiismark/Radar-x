// Radar X — painel de controle. Edita o estado da sala, envia ao programa em tempo
// real (canal) e guarda no Supabase. Entra pelo link secreto: ?painel=<chave do painel>.
import { criarCanal } from './sinal.js';
import { QUADROS, completar, aplicarQuadro, porcentagens, criarSala, abrirPainel, gravarEstado, gravarMidia, reduzirImagem } from './estado.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const extra = params.get('sinal') === 'local' ? '&sinal=local' : '';
let chavePainel = params.get('painel') || '';
let chave = '', E = null, canal = null;

// ---------------- Entrada: criar ou abrir a sala ----------------
function guardarLink() { try { localStorage.setItem('rx.painel', chavePainel); } catch (e) {} }
if (!chavePainel) { try { chavePainel = localStorage.getItem('rx.painel') || ''; } catch (e) {} if (chavePainel) { location.replace('painel.html?painel=' + chavePainel + extra); } }
async function entrar() {
  if (!chavePainel) { $('inicio').hidden = false; return; }
  let r = null;
  try { r = await abrirPainel(chavePainel); } catch (e) { $('inicio').hidden = false; $('erro').textContent = 'Não consegui falar com o banco: ' + (e.message || e); return; }
  if (!r) {
    try { localStorage.removeItem('rx.painel'); } catch (e) {}
    $('inicio').hidden = false; $('erro').textContent = 'Este link de painel não existe. Crie uma sala nova.'; return;
  }
  chave = r.chave; E = completar(r.estado); guardarLink();
  $('app').hidden = false;
  iniciar();
  if (!r.estado || !r.estado.v) salvarJa();
}
$('criar').onclick = async () => {
  $('criar').disabled = true; $('erro').textContent = '';
  try { const s = await criarSala(); location.href = 'painel.html?painel=' + s.chave_painel + extra; }
  catch (e) { $('erro').textContent = 'Não consegui criar a sala: ' + (e.message || e); $('criar').disabled = false; }
};

// ---------------- Ler e gravar campos pelo caminho ("tweet.texto") ----------------
function ler(caminho) { return caminho.split('.').reduce((o, k) => (o ? o[k] : undefined), E); }
function por(caminho, valor) { const p = caminho.split('.'); const fim = p.pop(); p.reduce((o, k) => o[k], E)[fim] = valor; }
function preencher() {
  document.querySelectorAll('[data-c]').forEach((el) => {
    const v = ler(el.dataset.c);
    if (el.type === 'checkbox') el.checked = !!v; else if (document.activeElement !== el) el.value = v ?? '';
  });
  document.querySelectorAll('[data-lista]').forEach((el) => { if (document.activeElement !== el) el.value = (ler(el.dataset.lista) || []).join('\n'); });
  document.querySelectorAll('#quadros button').forEach((b) => b.classList.toggle('ativo', b.dataset.q === E.quadro));
  desenharOpcoes();
}

// ---------------- Enviar e salvar ----------------
let tEnvio = 0, tSalvar = 0, salvando = false, pendente = false;
function mudou() {
  clearTimeout(tEnvio); tEnvio = setTimeout(() => canal && canal.enviar({ t: 'estado', e: E }), 70);
  clearTimeout(tSalvar); tSalvar = setTimeout(salvarJa, 700);
  chip('cSalvo', 'Salvando…', '');
}
async function salvarJa() {
  if (salvando) { pendente = true; return; }
  salvando = true;
  try { await gravarEstado(chavePainel, E); chip('cSalvo', 'Salvo', 'ok'); }
  catch (e) { chip('cSalvo', 'Não salvou: ' + String(e.message || e).slice(0, 40), 'ruim'); }
  salvando = false;
  if (pendente) { pendente = false; salvarJa(); }
}
function chip(id, texto, classe) { const c = $(id); c.textContent = texto; c.className = 'chip ' + (classe || ''); }

// ---------------- Enquete ----------------
function desenharOpcoes() {
  const cx = $('opcoes'), ops = E.enquete.opcoes, { pct } = porcentagens(ops);
  if (cx.children.length !== ops.length) {
    cx.innerHTML = ops.map((_, i) => `<div class="fila" data-i="${i}"><input type="text" maxlength="14" aria-label="Opção ${i + 1}"><input type="number" min="0" step="1" aria-label="Votos"><span class="pct"></span><button class="sec mini" data-mais="1">+1</button><button class="sec mini" data-mais="10">+10</button>${ops.length > 2 ? '<button class="perigo mini" data-tirar="1">×</button>' : ''}</div>`).join('');
  }
  ops.forEach((o, i) => {
    const [txt, num] = cx.children[i].querySelectorAll('input');
    if (document.activeElement !== txt) txt.value = o.t;
    if (document.activeElement !== num) num.value = o.v;
    cx.children[i].querySelector('.pct').textContent = pct[i] + '%';
  });
  $('addOpcao').disabled = ops.length >= 4;
}
let simulador = 0;
function ligarEnquete() {
  $('opcoes').addEventListener('input', (ev) => {
    const linha = ev.target.closest('[data-i]'); if (!linha) return;
    const o = E.enquete.opcoes[+linha.dataset.i];
    if (ev.target.type === 'number') o.v = Math.max(0, Math.round(+ev.target.value || 0)); else o.t = ev.target.value;
    desenharOpcoes(); mudou();
  });
  $('opcoes').addEventListener('click', (ev) => {
    const linha = ev.target.closest('[data-i]'); if (!linha || ev.target.tagName !== 'BUTTON') return;
    const i = +linha.dataset.i;
    if (ev.target.dataset.mais) E.enquete.opcoes[i].v += +ev.target.dataset.mais;
    else if (ev.target.dataset.tirar) { E.enquete.opcoes.splice(i, 1); $('opcoes').innerHTML = ''; }
    desenharOpcoes(); mudou();
  });
  $('addOpcao').onclick = () => { if (E.enquete.opcoes.length < 4) { E.enquete.opcoes.push({ t: 'Opção ' + (E.enquete.opcoes.length + 1), v: 0 }); $('opcoes').innerHTML = ''; desenharOpcoes(); mudou(); } };
  $('zerar').onclick = () => { E.enquete.opcoes.forEach((o) => { o.v = 0; }); desenharOpcoes(); mudou(); };
  $('simular').onclick = () => {
    if (simulador) { clearInterval(simulador); simulador = 0; }
    else simulador = setInterval(() => {
      if (!E.enquete.aberta) return;
      const ops = E.enquete.opcoes; ops[Math.random() < 0.62 ? 0 : 1 + Math.floor(Math.random() * (ops.length - 1))].v += 1 + Math.floor(Math.random() * 3);
      desenharOpcoes(); mudou();
    }, 700);
    $('simular').classList.toggle('ativo', !!simulador); $('simular').textContent = simulador ? 'Parar simulação' : 'Simular votos';
  };
}

// ---------------- Imagens ----------------
function ligarMidias() {
  document.querySelectorAll('[data-midia]').forEach((el) => {
    el.onchange = async () => {
      const f = el.files && el.files[0]; if (!f) return;
      const nome = el.dataset.midia; chip('cSalvo', 'Enviando imagem…', '');
      try {
        const png = el.dataset.png === '1';
        const dados = await reduzirImagem(f, +el.dataset.w, +el.dataset.h, el.dataset.cobrir === '1', 0.85, png ? 'image/png' : 'image/jpeg');
        await gravarMidia(chavePainel, nome, dados);
        E.midias[nome] = Date.now(); mudou();
      } catch (e) { chip('cSalvo', 'Imagem não enviada: ' + String(e.message || e).slice(0, 40), 'ruim'); }
      el.value = '';
    };
  });
  document.querySelectorAll('[data-rm]').forEach((b) => {
    b.onclick = async () => {
      const nome = b.dataset.rm;
      try { await gravarMidia(chavePainel, nome, ''); E.midias[nome] = 0; mudou(); }
      catch (e) { chip('cSalvo', 'Não removeu: ' + String(e.message || e).slice(0, 40), 'ruim'); }
    };
  });
}

// ---------------- Estado do programa (vem pelo canal) ----------------
let vistoEm = 0, somLigado = false;
function aoCanal(m) {
  if (!m || !m.t) return;
  if (m.t === 'status' && m.de === 'programa') {
    vistoEm = Date.now();
    chip('cPrograma', `Programa: no ar · ${m.fpsPagina} q/s`, 'ok');
    const cam = m.video === 'connected';
    chip('cCamera', cam ? `Câmera: ${m.fpsVideo} q/s` + (m.iphone && m.iphone.recorte ? ` · recorte ${m.iphone.ms} ms` : '') : 'Câmera: ' + (m.video === 'aguardando' ? 'aguardando' : m.video), cam ? 'ok' : '');
  } else if (m.t === 'medicao') $('resultado').value = m.texto;
}
setInterval(() => { if (vistoEm && Date.now() - vistoEm > 6000) { chip('cPrograma', 'Programa: fora do ar', 'ruim'); chip('cCamera', 'Câmera: —', ''); } }, 2000);

// ---------------- Partida ----------------
function iniciar() {
  $('quadros').innerHTML = Object.entries(QUADROS).map(([id, q]) => `<button class="sec" data-q="${id}">${q.nome}</button>`).join('');
  $('quadros').onclick = (ev) => { const b = ev.target.closest('[data-q]'); if (!b) return; aplicarQuadro(E, b.dataset.q); preencher(); mudou(); };
  document.querySelectorAll('[data-c]').forEach((el) => {
    const ev = el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input';
    el.addEventListener(ev, () => {
      por(el.dataset.c, el.type === 'checkbox' ? el.checked : (el.type === 'range' || el.type === 'number') ? +el.value : el.value);
      mudou();
    });
  });
  document.querySelectorAll('[data-lista]').forEach((el) => el.addEventListener('input', () => {
    por(el.dataset.lista, el.value.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 20)); mudou();
  }));
  ligarEnquete(); ligarMidias(); preencher();

  const u = (arq, mais) => { const x = new URL(arq, location.href); x.search = '?sala=' + chave + extra + (mais || ''); return x.href; };
  $('lPrograma').textContent = u('programa.html'); $('lCamera').textContent = u('camera.html');
  try { const q = window.qrcode(0, 'M'); q.addData(u('camera.html')); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 5, margin: 2, scalable: true }); } catch (e) {}
  if (matchMedia('(min-width: 980px)').matches) $('quadroPrevia').src = u('programa.html', '&previa=1');

  canal = criarCanal(chave, aoCanal, (st) => { if (st === 'aberto') { canal.enviar({ t: 'ping' }); canal.enviar({ t: 'estado', e: E }); } else chip('cPrograma', 'Sem canal em tempo real', 'ruim'); });
  $('som').onclick = () => { somLigado = !somLigado; canal.enviar({ t: 'som', v: somLigado }); $('som').textContent = somLigado ? 'Desligar som do iPhone no programa' : 'Ligar som do iPhone no programa'; $('som').classList.toggle('ativo', somLigado); };
  $('medir').onclick = () => { canal.enviar({ t: 'medir', s: 60 }); $('resultado').value = 'Medindo por 60 segundos…'; };
  chip('cSalvo', 'Salvo', 'ok');
}
entrar();
