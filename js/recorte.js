// Radar X — reconhecimento da pessoa e empacotamento do vídeo.
// O modelo devolve, para cada pixel, a probabilidade de ser "pessoa" (0 a 1).
// O Empacotador desenha num único quadro: à esquerda a imagem da câmera, à direita
// (em meia resolução) a máscara em tons de cinza. Assim o recorte viaja junto com o
// vídeo e quem recebe só precisa aplicar a máscara — operação barata para o notebook.

const BASE = new URL('../vendor/', import.meta.url).href;

export async function criarRecorte(motorPedido = 'auto') {
  const { FilesetResolver, ImageSegmenter } = await import(BASE + 'mediapipe/vision_bundle.mjs');
  const arquivos = await FilesetResolver.forVisionTasks(BASE + 'mediapipe/wasm');
  const ordem = motorPedido === 'CPU' ? ['CPU'] : motorPedido === 'GPU' ? ['GPU', 'CPU'] : ['GPU', 'CPU'];
  let ultimoErro = null;
  for (const motor of ordem) {
    try {
      const seg = await ImageSegmenter.createFromOptions(arquivos, {
        baseOptions: { modelAssetPath: BASE + 'modelo/selfie.tflite', delegate: motor },
        runningMode: 'VIDEO',
        outputConfidenceMasks: true,
        outputCategoryMask: false,
      });
      return { motor, seg };
    } catch (e) { ultimoErro = e; }
  }
  throw ultimoErro || new Error('Não foi possível iniciar o recorte.');
}

const par = (n, m = 2) => Math.max(m, Math.round(n / m) * m);

export class Empacotador {
  constructor({ larguraMax = 720, alturaMax = 1280, suavizarTempo = 0.25 } = {}) {
    this.larguraMax = larguraMax;
    this.alturaMax = alturaMax;
    this.suavizarTempo = suavizarTempo; // 0 = sem mistura com o quadro anterior
    this.tela = document.createElement('canvas');
    this.ctx = this.tela.getContext('2d', { alpha: false });
    this.entrada = document.createElement('canvas'); // imagem reduzida que vai para o modelo
    this.ectx = this.entrada.getContext('2d', { alpha: false });
    this.mascara = document.createElement('canvas');
    this.mctx = this.mascara.getContext('2d');
    this.cw = 0; this.ch = 0;
    this.recorte = null;       // { motor, seg }
    this.anterior = null;      // máscara do quadro anterior (suavização)
    this.imagem = null;        // ImageData da máscara
    this.caixa = null;         // caixa da pessoa, normalizada 0..1
    this.msRecorte = 0;
    this.quadros = 0;
    this.pular = 1;            // recorta 1 a cada N quadros quando o aparelho não acompanha
    this.ultimoTs = 0;
    this.falhas = 0;
  }

  ajustar(vw, vh) {
    const esc = Math.min(1, this.larguraMax / vw, this.alturaMax / vh);
    const cw = par(vw * esc, 4), ch = par(vh * esc, 2);
    if (cw === this.cw && ch === this.ch) return;
    this.cw = cw; this.ch = ch;
    this.tela.width = cw + cw / 2; this.tela.height = ch;
    const ew = 256, eh = par(256 * ch / cw, 2);
    this.entrada.width = ew; this.entrada.height = eh;
    this.mascara.width = ew; this.mascara.height = eh;
    this.imagem = this.mctx.createImageData(ew, eh);
    this.imagem.data.fill(255);
    this.anterior = null;
    this.ctx.fillStyle = '#000';
    this.ctx.fillRect(0, 0, this.tela.width, this.tela.height);
  }

  // Desenha um quadro empacotado a partir de <video> (ou outro canvas).
  quadro(fonte, vw, vh) {
    if (!vw || !vh) return false;
    this.ajustar(vw, vh);
    const { ctx, cw, ch } = this;
    this.quadros++;
    const recortarAgora = this.recorte && (this.quadros % this.pular === 0 || !this.anterior);
    if (recortarAgora) this._recortar(fonte);
    ctx.drawImage(fonte, 0, 0, cw, ch);
    ctx.fillStyle = '#000';
    ctx.fillRect(cw, 0, cw / 2, ch);
    if (this.anterior) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.mascara, cw, 0, cw / 2, ch / 2);
    } else {
      // Sem recorte disponível: máscara toda branca (pessoa = quadro inteiro).
      ctx.fillStyle = '#fff';
      ctx.fillRect(cw, 0, cw / 2, ch / 2);
    }
    return true;
  }

  _recortar(fonte) {
    const { entrada, ectx } = this;
    const ew = entrada.width, eh = entrada.height;
    ectx.drawImage(fonte, 0, 0, ew, eh);
    let ts = performance.now();
    if (ts <= this.ultimoTs) ts = this.ultimoTs + 1;
    this.ultimoTs = ts;
    const t0 = performance.now();
    try {
      this.recorte.seg.segmentForVideo(entrada, ts, (res) => {
        const m = res.confidenceMasks && res.confidenceMasks[0];
        if (!m) return;
        const a = m.getAsFloat32Array();
        if (a.length !== ew * eh) return;
        this._gravarMascara(a, ew, eh);
      });
      this.falhas = 0;
    } catch (e) {
      this.falhas++;
      this.ultimoErro = String(e.message || e);
    }
    const ms = performance.now() - t0;
    this.msRecorte = this.msRecorte ? this.msRecorte * 0.9 + ms * 0.1 : ms;
    // Se o recorte demora mais que um quadro, recorta em quadros alternados.
    if (this.quadros % 30 === 0) this.pular = this.msRecorte > 45 ? 3 : this.msRecorte > 26 ? 2 : 1;
  }

  _gravarMascara(a, ew, eh) {
    const d = this.imagem.data;
    const k = this.suavizarTempo;
    let ant = this.anterior;
    if (!ant || ant.length !== a.length) { ant = this.anterior = new Float32Array(a.length); ant.set(a); }
    let x0 = ew, y0 = eh, x1 = -1, y1 = -1, soma = 0;
    for (let y = 0, i = 0; y < eh; y++) {
      for (let x = 0; x < ew; x++, i++) {
        const v = k ? a[i] * (1 - k) + ant[i] * k : a[i];
        ant[i] = v;
        const c = v >= 1 ? 255 : v <= 0 ? 0 : (v * 255) | 0;
        const j = i << 2;
        d[j] = c; d[j + 1] = c; d[j + 2] = c;
        if (v > 0.5) { soma++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
    }
    this.mctx.putImageData(this.imagem, 0, 0);
    this.caixa = soma > ew * eh * 0.02
      ? { x0: x0 / ew, y0: y0 / eh, x1: (x1 + 1) / ew, y1: (y1 + 1) / eh, area: soma / (ew * eh) }
      : null;
  }
}
