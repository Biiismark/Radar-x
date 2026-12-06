// Radar X — página da câmera (iPhone). Captura, recorta a pessoa e envia ao programa.
import { lerSala, conectarComoCamera } from './sinal.js';
import { criarRecorte, Empacotador } from './recorte.js';

const CFG = window.RADARX || {};
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

const estado = {
  frente: params.get('camera') !== 'traseira',
  mic: params.get('mic') !== '0',
  motor: (params.get('motor') || 'auto'),   // auto | GPU | CPU
  formato: 'empacotado',                    // empacotado | bruto (pedido pelo programa)
  qualidade: params.get('qualidade') === 'alta' ? 'alta' : 'padrao',
  fluxoCamera: null, trilhaTela: null, conexao: null, wake: null,
  fpsEnvio: 0, contador: 0, ultimoSegundo: performance.now(), ultimaCaixa: 0,
};

const video = document.createElement('video');
video.playsInline = true; video.muted = true; video.autoplay = true;
video.setAttribute('playsinline', ''); video.setAttribute('muted', '');

// Qualidade da imagem: tamanho enviado, tamanho pedido à câmera e taxa de vídeo.
// "alta" envia 900×1600 (o quadro empacotado fica em 1350×1600, dentro do que o H.264 comum aceita).
const QUAL = {
  padrao: { w: 720, h: 1280, capW: 1280, capH: 720, taxa: 5000000 },
  alta: { w: 900, h: 1600, capW: 1920, capH: 1080, taxa: 7500000 },
};
const emp = new Empacotador({ larguraMax: QUAL[estado.qualidade].w, alturaMax: QUAL[estado.qualidade].h });
function mostrarCamera() {
  por('eCamera', `${video.videoWidth}×${video.videoHeight}` + (video.videoWidth > video.videoHeight ? ' — vire o celular na vertical' : (estado.qualidade === 'alta' ? ' · qualidade alta' : '')),
    video.videoWidth > video.videoHeight ? 'espera' : 'ok');
}
async function aplicarQualidade(q) {
  q = q === 'alta' ? 'alta' : 'padrao';
  if (q === estado.qualidade) return;
  estado.qualidade = q; const Q = QUAL[q];
  emp.larguraMax = Q.w; emp.alturaMax = Q.h;
  if (estado.conexao) estado.conexao.taxaDeVideo(Q.taxa);
  const tr = estado.fluxoCamera && estado.fluxoCamera.getVideoTracks()[0];
  if (tr && !params.get('lw')) {              // muda a captura sem derrubar a conexão
    try { await tr.applyConstraints({ width: { ideal: Q.capW }, height: { ideal: Q.capH }, frameRate: { ideal: (CFG.video && CFG.video.fps) || 30 } }); } catch (e) {}
  }
  setTimeout(mostrarCamera, 800);
}

function avisar(texto) { const a = $('aviso'); a.textContent = texto; a.style.display = texto ? 'block' : 'none'; }
function por(id, texto, classe) { const e = $(id); e.textContent = texto; e.className = classe || ''; }

$('sala').value = lerSala();
$('previa').appendChild(video);
$('previa').appendChild(emp.tela);

async function abrirCamera() {
  if (estado.fluxoCamera) estado.fluxoCamera.getTracks().forEach((t) => t.stop());
  const v = {
    facingMode: estado.frente ? 'user' : 'environment',
    width: { ideal: +params.get('lw') || QUAL[estado.qualidade].capW }, height: { ideal: +params.get('lh') || QUAL[estado.qualidade].capH },
    frameRate: { ideal: (CFG.video && CFG.video.fps) || 30 },
  };
  const a = estado.mic ? { echoCancellation: true, noiseSuppression: true, autoGainControl: true } : false;
  let fluxo;
  try {
    fluxo = await navigator.mediaDevices.getUserMedia({ video: v, audio: a });
  } catch (e) {
    if (!a) throw e;
    fluxo = await navigator.mediaDevices.getUserMedia({ video: v, audio: false }); // segue sem microfone
    estado.mic = false; $('mic').textContent = 'Microfone: sem permissão';
  }
  estado.fluxoCamera = fluxo;
  video.srcObject = fluxo;
  await video.play();
  await new Promise((r) => { if (video.videoWidth) r(); else video.onloadedmetadata = () => r(); });
  mostrarCamera();
}

async function carregarRecorte() {
  por('eRecorte', 'carregando (uns 15 MB na primeira vez)…', 'espera');
  try {
    emp.recorte = await criarRecorte(estado.motor);
    por('eRecorte', 'pronto · ' + emp.recorte.motor, 'ok');
  } catch (e) {
    emp.recorte = null;
    por('eRecorte', 'não iniciou neste aparelho: ' + String(e.message || e).slice(0, 80), 'ruim');
  }
}

function trilhaDeVideoAtual() {
  if (estado.formato === 'empacotado' && estado.trilhaTela) return estado.trilhaTela;
  return estado.fluxoCamera ? estado.fluxoCamera.getVideoTracks()[0] : null;
}

function laco() {
  if (estado.formato === 'empacotado') {
    if (emp.quadro(video, video.videoWidth, video.videoHeight)) estado.contador++;
    if (emp.falhas > 20 && emp.recorte) {            // o recorte travou: tenta o outro motor uma vez
      const era = emp.recorte.motor; emp.recorte = null; emp.falhas = 0;
      if (era === 'GPU') { estado.motor = 'CPU'; carregarRecorte(); }
      else por('eRecorte', 'falhou: ' + (emp.ultimoErro || '').slice(0, 80), 'ruim');
    }
  } else estado.contador++;
  const agora = performance.now();
  if (agora - estado.ultimaCaixa > 120 && estado.conexao && emp.caixa) {
    estado.ultimaCaixa = agora;
    estado.conexao.enviar({ t: 'cx', ...emp.caixa });
  }
  if (agora - estado.ultimoSegundo >= 1000) {
    estado.fpsEnvio = Math.round(estado.contador * 1000 / (agora - estado.ultimoSegundo));
    estado.contador = 0; estado.ultimoSegundo = agora;
    const txt = estado.formato === 'empacotado'
      ? `${estado.fpsEnvio} quadros/s · recorte ${emp.recorte ? emp.msRecorte.toFixed(0) + ' ms' : 'desligado'}` + (emp.pular > 1 ? ` (1 a cada ${emp.pular})` : '')
      : `${estado.fpsEnvio} quadros/s · vídeo sem recorte`;
    por('eEnvio', txt, estado.fpsEnvio >= 24 ? 'ok' : 'espera');
    if (estado.conexao) estado.conexao.enviar({
      t: 'est', fps: estado.fpsEnvio, ms: +emp.msRecorte.toFixed(1), motor: emp.recorte ? emp.recorte.motor : null,
      pular: emp.pular, w: emp.cw, h: emp.ch, formato: estado.formato, recorte: !!emp.recorte,
    });
  }
  agendar();
}
function agendar() {
  if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(laco);
  else setTimeout(laco, 33);
}

async function manterTelaLigada() {
  try { if ('wakeLock' in navigator) estado.wake = await navigator.wakeLock.request('screen'); } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') manterTelaLigada(); });

function aplicarFormato(f) {
  const podeTela = !!estado.trilhaTela;
  estado.formato = f === 'bruto' || !podeTela ? 'bruto' : 'empacotado';
  if (estado.conexao) {
    estado.conexao.trocarVideo(trilhaDeVideoAtual());
    estado.conexao.enviar({ t: 'formato', v: estado.formato });
  }
  // O <video> fica sempre na página (o Safari pausa vídeos fora dela); só muda quem aparece.
  const emPacote = estado.formato === 'empacotado';
  emp.tela.style.display = emPacote ? 'block' : 'none';
  video.className = emPacote ? 'minimo' : '';
  $('notaPrevia').style.display = estado.formato === 'empacotado' ? 'block' : 'none';
}

async function ligar() {
  const sala = ($('sala').value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (sala.length < 4) { avisar('Digite o código da sala que aparece na página do programa.'); return; }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    avisar('Este navegador não liberou a câmera. Abra esta página pelo Safari, em um endereço https://.'); return;
  }
  avisar(''); $('ligar').disabled = true; $('ligar').textContent = 'Ligando…';
  try { await abrirCamera(); } catch (e) {
    avisar('Não consegui abrir a câmera: ' + (e.message || e) + '. Confira a permissão em Ajustes › Safari › Câmera.');
    $('ligar').disabled = false; $('ligar').textContent = 'Ligar câmera'; return;
  }
  $('cartaoSala').style.display = 'none';
  $('previa').style.display = 'block'; $('cartaoEstado').style.display = 'block'; $('cartaoBotoes').style.display = 'block';

  emp.quadro(video, video.videoWidth, video.videoHeight);
  if (emp.tela.captureStream) {
    try { estado.trilhaTela = emp.tela.captureStream((CFG.video && CFG.video.fps) || 30).getVideoTracks()[0]; } catch (e) { estado.trilhaTela = null; }
  }
  if (!estado.trilhaTela) avisar('Este navegador não envia o vídeo recortado; vou enviar a câmera sem recorte e o notebook faz o recorte.');
  aplicarFormato(estado.trilhaTela ? 'empacotado' : 'bruto');
  agendar();
  manterTelaLigada();
  carregarRecorte();

  estado.conexao = conectarComoCamera({
    sala,
    obterTrilhas: () => ({ video: trilhaDeVideoAtual(), audio: estado.mic && estado.fluxoCamera ? estado.fluxoCamera.getAudioTracks()[0] : null }),
    aoEstado: (qual, v) => {
      if (qual === 'video') {
        const mapa = { chamando: ['chamando o programa…', 'espera'], connecting: ['conectando…', 'espera'], connected: ['conectado', 'ok'],
          disconnected: ['conexão oscilou…', 'espera'], failed: ['falhou — tentando de novo', 'ruim'], closed: ['procurando…', 'espera'] };
        const m = mapa[v] || [v, '']; por('ePrograma', m[0], m[1]);
      } else if (qual === 'dados' && v === 'aberto') {
        estado.conexao.enviar({ t: 'formato', v: estado.formato });
      } else if (qual === 'sinal') {
        if (v === 'aberto') por('ePrograma', 'canal conectado · aguardando programa', 'espera');
        else por('ePrograma', 'falha no canal de sinalização (' + v + ')', 'ruim');
      } else if (qual === 'erro') por('ePrograma', 'erro: ' + v, 'ruim');
    },
    aoMensagem: (m) => { if (m.t === 'modo') aplicarFormato(m.v); else if (m.t === 'qualidade') aplicarQualidade(m.v); },
  });
  estado.conexao.taxaDeVideo(QUAL[estado.qualidade].taxa);
  if (estado.conexao.tipoSinal === 'local') avisar('Modo local: o programa precisa estar aberto neste mesmo navegador. Para usar o iPhone, preencha o Supabase em js/config.js.');
}

$('ligar').onclick = ligar;
$('trocar').onclick = async () => {
  estado.frente = !estado.frente;
  try { await abrirCamera(); if (estado.conexao) { estado.conexao.trocarVideo(trilhaDeVideoAtual()); estado.conexao.trocarAudio(estado.fluxoCamera.getAudioTracks()[0]); } } catch (e) { avisar('Não consegui trocar de câmera: ' + (e.message || e)); }
};
$('mic').onclick = () => {
  const t = estado.fluxoCamera && estado.fluxoCamera.getAudioTracks()[0];
  if (!t) return;
  t.enabled = !t.enabled; $('mic').textContent = 'Microfone: ' + (t.enabled ? 'ligado' : 'mudo');
};
$('motor').onclick = async () => {
  estado.motor = estado.motor === 'auto' ? 'CPU' : estado.motor === 'CPU' ? 'GPU' : 'auto';
  $('motor').textContent = 'Recorte: ' + (estado.motor === 'auto' ? 'automático' : estado.motor);
  const antigo = emp.recorte; emp.recorte = null;
  try { antigo && antigo.seg.close(); } catch (e) {}
  await carregarRecorte();
};
$('espelho').onclick = () => {
  const p = $('previa'); const on = p.style.transform !== 'scaleX(-1)';
  p.style.transform = on ? 'scaleX(-1)' : ''; $('espelho').textContent = 'Prévia: ' + (on ? 'espelhada' : 'normal');
};

if (params.get('auto') === '1' && $('sala').value) ligar();
