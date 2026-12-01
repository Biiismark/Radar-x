// Radar X — músicas e vinhetas geradas pelo próprio sistema (Web Audio).
// Nenhum arquivo de áudio é baixado: cada faixa é uma receita (andamento, acordes, instrumentos)
// transformada em som na hora, dentro do navegador. Como a composição e o som são do próprio
// sistema, não há gravação nem obra de terceiros envolvida.
// A faixa é calculada uma vez (alguns segundos de trabalho) e depois toca em laço, quase sem custo.

const SR = 44100;
const ESCALA = { m: [0, 2, 3, 5, 7, 8, 10], M: [0, 2, 4, 5, 7, 9, 11] };
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// p = padrão de 16 passos por compasso: X forte, x normal, . silêncio
export const FAIXAS = [
  { id: 'plantao', nome: 'Plantão', clima: 'sério, ritmo firme', bpm: 120, tom: 50, modo: 'm', prog: [0, 5, 2, 6],
    cordas: { p: 'X.x.x.x.X.x.x.x.', vol: 0.5 }, baixo: { p: 'X.x.x.x.X.x.x.x.', vol: 0.62 }, pad: { vol: 0.2 },
    bumbo: 'X...x...X...x...', chim: '..x...x...x...x.', timp: 4, motivo: { inst: 'sino', vol: 0.3, notas: [[0, 4, 3], [3, 3, 1], [4, 2, 4], [16, 4, 3], [19, 6, 1], [20, 4, 6]] } },
  { id: 'manchete', nome: 'Manchete', clima: 'ágil, de abertura', bpm: 126, tom: 52, modo: 'm', prog: [0, 6, 5, 6],
    cordas: { p: 'X..x..x.X..x..x.', vol: 0.5 }, baixo: { p: 'X..x..x.X..x..x.', vol: 0.6 }, arp: { p: 'x.x.x.x.x.x.x.x.', vol: 0.2 },
    bumbo: 'X...X...X...X...', chim: 'x.x.x.x.x.x.x.x.', palma: '....X.......X...', motivo: { inst: 'metal', vol: 0.26, notas: [[0, 0, 2], [2, 2, 2], [4, 4, 6], [16, 4, 2], [18, 3, 2], [20, 2, 6]] } },
  { id: 'urgente', nome: 'Urgente', clima: 'tenso e rápido', bpm: 138, tom: 48, modo: 'm', prog: [0, 0, 5, 6],
    cordas: { p: 'XxxxXxxxXxxxXxxx', vol: 0.36 }, baixo: { p: 'X.x.X.x.X.x.X.x.', vol: 0.62 }, tique: 'x...x...x...x...',
    bumbo: 'X.....x.X.......', timp: 2, motivo: { inst: 'metal', vol: 0.24, notas: [[0, 4, 2], [2, 4, 2], [4, 4, 2], [6, 5, 6], [16, 4, 2], [18, 4, 2], [20, 4, 2], [22, 2, 6]] } },
  { id: 'redacao', nome: 'Redação', clima: 'fundo neutro para falar', bpm: 108, tom: 45, modo: 'm', prog: [0, 3, 5, 4],
    pad: { vol: 0.3 }, arp: { p: 'x.x.x.x.x.x.x.x.', vol: 0.3 }, baixo: { p: 'X.......x.......', vol: 0.5, longo: true }, tique: 'x.x.x.x.x.x.x.x.', chim: '....x.......x...' },
  { id: 'giro', nome: 'Giro de Notícias', clima: 'leve e animado', bpm: 124, tom: 55, modo: 'M', prog: [0, 4, 5, 3],
    cordas: { p: 'X.x.x.x.X.x.x.x.', vol: 0.42 }, baixo: { p: 'X..x..x.X..x..x.', vol: 0.58 }, arp: { p: 'x.x.x.x.x.x.x.x.', vol: 0.24 },
    bumbo: 'X...X...X...X...', chim: '..x...x...x...x.', palma: '....X.......X...', motivo: { inst: 'sino', vol: 0.28, notas: [[0, 2, 2], [2, 4, 2], [4, 5, 4], [8, 4, 6], [16, 2, 2], [18, 4, 2], [20, 7, 8]] } },
  { id: 'mercado', nome: 'Mercado', clima: 'economia, sóbrio', bpm: 112, tom: 53, modo: 'M', prog: [0, 5, 3, 4],
    pad: { vol: 0.26 }, arp: { p: 'x..x..x.x..x..x.', vol: 0.34 }, baixo: { p: 'X.....x.X.....x.', vol: 0.55 }, chim: 'x.x.x.x.x.x.x.x.', bumbo: 'X.......X.......' },
  { id: 'tecnologia', nome: 'Tecnologia', clima: 'eletrônico, moderno', bpm: 118, tom: 47, modo: 'm', prog: [0, 5, 2, 6],
    arp: { p: 'xxxxxxxxxxxxxxxx', vol: 0.26, onda: 'square' }, baixo: { p: 'X..x..X...x.X...', vol: 0.64 }, pad: { vol: 0.2, bombear: true },
    bumbo: 'X...X...X...X...', chim: '..x...x...x...x.', palma: '....X.......X...' },
  { id: 'madrugada', nome: 'Madrugada', clima: 'calmo, sem bateria', bpm: 84, tom: 45, modo: 'm', prog: [0, 5, 3, 6],
    pad: { vol: 0.4 }, arp: { p: 'x...x...x...x...', vol: 0.3 }, baixo: { p: 'X...............', vol: 0.45, longo: true }, motivo: { inst: 'sino', vol: 0.22, notas: [[4, 4, 8], [20, 2, 8]] } },
  { id: 'debate', nome: 'Debate', clima: 'discreto, mantém a atenção', bpm: 100, tom: 50, modo: 'm', prog: [0, 6, 5, 4],
    pad: { vol: 0.26 }, baixo: { p: 'X.x.x.x.X.x.x.x.', vol: 0.5 }, tique: 'x.x.x.x.x.x.x.x.', bumbo: 'X.........x.....' },
  { id: 'investigacao', nome: 'Investigação', clima: 'escuro, suspense', bpm: 92, tom: 48, modo: 'm', prog: [0, 5, 0, 6],
    pad: { vol: 0.36 }, baixo: { p: 'X.....x...x.....', vol: 0.56 }, tique: 'x...x...x...x...', timp: 4, motivo: { inst: 'sino', vol: 0.22, notas: [[0, 0, 6], [6, 2, 6], [16, 1, 6], [22, 0, 8]] } },
  { id: 'esporte', nome: 'Esporte', clima: 'energia alta', bpm: 132, tom: 52, modo: 'M', prog: [0, 3, 4, 3],
    cordas: { p: 'X.xxX.x.X.xxX.x.', vol: 0.42 }, baixo: { p: 'X.x.X.x.X.x.X.x.', vol: 0.62 },
    bumbo: 'X...X...X...X...', chim: 'x.x.x.x.x.x.x.x.', palma: '....X.......X..x', motivo: { inst: 'metal', vol: 0.28, notas: [[0, 4, 3], [3, 4, 1], [4, 7, 4], [16, 5, 3], [19, 5, 1], [20, 4, 6]] } },
  { id: 'boanoticia', nome: 'Boa Notícia', clima: 'positivo, acolhedor', bpm: 110, tom: 48, modo: 'M', prog: [0, 4, 5, 3],
    pad: { vol: 0.3 }, arp: { p: 'x.x.x.x.x.x.x.x.', vol: 0.3 }, baixo: { p: 'X.....x.X.......', vol: 0.5 }, chim: '..x...x...x...x.', bumbo: 'X.......X.......',
    motivo: { inst: 'sino', vol: 0.24, notas: [[0, 4, 4], [4, 5, 4], [8, 7, 8], [16, 5, 4], [20, 4, 8]] } },
  { id: 'contagem', nome: 'Contagem', clima: 'relógio, expectativa', bpm: 120, tom: 52, modo: 'm', prog: [0, 0, 5, 6],
    tique: 'X.x.X.x.X.x.X.x.', baixo: { p: 'X.x.x.x.X.x.x.x.', vol: 0.56 }, pad: { vol: 0.22 }, cordas: { p: '........X.x.x.x.', vol: 0.3 }, timp: 4 },
  { id: 'tensao', nome: 'Tensão', clima: 'grave, dramático', bpm: 96, tom: 50, modo: 'm', prog: [0, 1, 0, 6],
    cordas: { p: 'xxxxxxxxxxxxxxxx', vol: 0.26, grave: true }, pad: { vol: 0.3 }, baixo: { p: 'X...............', vol: 0.6, longo: true }, timp: 2, tique: '....x.......x...' },
  { id: 'bastidores', nome: 'Bastidores', clima: 'conversa, descontraído', bpm: 104, tom: 55, modo: 'm', prog: [0, 3, 6, 2],
    pad: { vol: 0.26 }, arp: { p: 'x..x..x...x.x...', vol: 0.34 }, baixo: { p: 'X..x......x.x...', vol: 0.56 }, bumbo: 'X.....x...X.....', chim: 'x.x.x.x.x.x.x.x.', palma: '....x.......x...' },
  { id: 'trending', nome: 'Trending', clima: 'pop, redes sociais', bpm: 128, tom: 54, modo: 'm', prog: [0, 5, 2, 6],
    pad: { vol: 0.34, bombear: true }, arp: { p: 'x.x.x.x.x.x.x.x.', vol: 0.26, onda: 'square' }, baixo: { p: 'X.x...x.X.x...x.', vol: 0.64 },
    bumbo: 'X...X...X...X...', chim: '..x...x...x...x.', palma: '....X.......X...', motivo: { inst: 'sino', vol: 0.24, notas: [[0, 4, 2], [2, 6, 2], [4, 7, 4], [16, 6, 2], [18, 4, 2], [20, 2, 4]] } },
  { id: 'fimdenoite', nome: 'Fim de Noite', clima: 'encerramento tranquilo', bpm: 78, tom: 53, modo: 'M', prog: [0, 5, 3, 4],
    pad: { vol: 0.42 }, baixo: { p: 'X...............', vol: 0.42, longo: true }, motivo: { inst: 'sino', vol: 0.28, notas: [[0, 4, 4], [4, 2, 4], [8, 0, 8], [16, 5, 4], [20, 4, 4], [24, 2, 8]] } },
  { id: 'abertura', nome: 'Grande Abertura', clima: 'cheio, de telejornal', bpm: 124, tom: 50, modo: 'm', prog: [0, 5, 2, 6],
    cordas: { p: 'X.x.x.x.X.x.x.x.', vol: 0.46 }, baixo: { p: 'X.x.x.x.X.x.x.x.', vol: 0.6 }, pad: { vol: 0.2 }, arp: { p: 'x.x.x.x.x.x.x.x.', vol: 0.16 },
    bumbo: 'X...X...X...X...', chim: 'x.x.x.x.x.x.x.x.', palma: '....X.......X...', timp: 2, motivo: { inst: 'metal', vol: 0.32, notas: [[0, 0, 3], [3, 2, 1], [4, 4, 4], [8, 7, 8], [16, 6, 3], [19, 4, 1], [20, 5, 4], [24, 4, 8]] } },
  { id: 'politica', nome: 'Política', clima: 'sóbrio, sem bateria', bpm: 116, tom: 45, modo: 'm', prog: [0, 6, 5, 4],
    cordas: { p: 'X.x.x.x.X.x.x.x.', vol: 0.46 }, baixo: { p: 'X.x.x.x.X.x.x.x.', vol: 0.56 }, pad: { vol: 0.22 }, timp: 4 },
  { id: 'mundo', nome: 'Mundo', clima: 'internacional, constante', bpm: 122, tom: 47, modo: 'm', prog: [0, 5, 6, 4],
    cordas: { p: 'X.x.x.x.X.x.x.x.', vol: 0.4 }, arp: { p: 'x.x.x.x.x.x.x.x.', vol: 0.24 }, baixo: { p: 'X..x..x.X..x..x.', vol: 0.58 },
    bumbo: 'X.......X.....x.', chim: '..x...x...x...x.', motivo: { inst: 'sino', vol: 0.24, notas: [[0, 4, 6], [6, 3, 2], [8, 2, 8], [16, 4, 6], [22, 6, 2], [24, 4, 8]] } },
];

export const VINHETAS = [
  { id: 'v-abertura', nome: 'Abertura' }, { id: 'v-urgente', nome: 'Urgente' }, { id: 'v-passagem', nome: 'Passagem' },
  { id: 'v-tweet', nome: 'Novo tweet' }, { id: 'v-notificacao', nome: 'Notificação' }, { id: 'v-resultado', nome: 'Resultado' },
  { id: 'v-suspense', nome: 'Suspense' }, { id: 'v-boa', nome: 'Boa notícia' }, { id: 'v-polemica', nome: 'Polêmica' }, { id: 'v-encerramento', nome: 'Encerramento' },
];

// ---------------- Instrumentos ----------------
function bufferRuido(ctx) {
  const b = ctx.createBuffer(1, SR * 2, SR), d = b.getChannelData(0); let s = 22222;
  for (let i = 0; i < d.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = s / 2147483648 - 1; }
  return b;
}
function bufferSala(ctx, seg = 2.2) {
  const n = Math.floor(SR * seg), b = ctx.createBuffer(2, n, SR); let s = 777;
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let y = 0;
    for (let i = 0; i < n; i++) { s = (s * 1664525 + 1013904223) >>> 0; const x = s / 2147483648 - 1; y = y * 0.55 + x * 0.45; d[i] = y * Math.pow(1 - i / n, 2.8); }
  }
  return b;
}
function criarMesa(ctx, bpm) {
  const saida = ctx.createDynamicsCompressor();
  saida.threshold.value = -16; saida.ratio.value = 3; saida.attack.value = 0.008; saida.release.value = 0.18; saida.knee.value = 8;
  saida.connect(ctx.destination);
  const sala = ctx.createConvolver(); sala.buffer = bufferSala(ctx);
  const gSala = ctx.createGain(); gSala.gain.value = 0.85; sala.connect(gSala); gSala.connect(saida);
  const eco = ctx.createDelay(1.5); eco.delayTime.value = Math.min(1.4, 60 / bpm * 0.75);
  const ecoF = ctx.createBiquadFilter(); ecoF.type = 'lowpass'; ecoF.frequency.value = 2600;
  const ecoV = ctx.createGain(); ecoV.gain.value = 0.34; eco.connect(ecoF); ecoF.connect(ecoV); ecoV.connect(eco);
  const gEco = ctx.createGain(); gEco.gain.value = 0.5; ecoF.connect(gEco); gEco.connect(saida);
  const ruido = bufferRuido(ctx);
  // canal da mesa: volume, filtros, mandadas para sala (reverberação) e eco
  function canal({ vol = 1, lp = 0, hp = 0, sala: s = 0, eco: e = 0, pan = 0, q = 0.7 } = {}) {
    const ent = ctx.createGain(); ent.gain.value = vol; let n = ent;
    if (hp) { const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; n.connect(f); n = f; }
    if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = q; n.connect(f); n = f; }
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; n.connect(p); n = p; }
    n.connect(saida);
    if (s) { const g = ctx.createGain(); g.gain.value = s; n.connect(g); g.connect(sala); }
    if (e) { const g = ctx.createGain(); g.gain.value = e; n.connect(g); g.connect(eco); }
    ent.fim = n; return ent;
  }
  return { ctx, saida, canal, ruido };
}
// nota com osciladores (um por desafinação), envelope ataque/queda/sustentação/soltura
function nota(ctx, dest, t, f, dur, { onda = 'sawtooth', vol = 0.3, a = 0.01, d = 0.08, s = 0.6, r = 0.08, des = [0] } = {}) {
  const g = ctx.createGain(), p = vol / Math.sqrt(des.length), fim = Math.max(t + a + d, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(p, t + a); g.gain.linearRampToValueAtTime(p * s, t + a + d);
  g.gain.setValueAtTime(p * s, fim); g.gain.linearRampToValueAtTime(0, fim + r);
  for (const c of des) { const o = ctx.createOscillator(); o.type = onda; o.frequency.value = f; o.detune.value = c; o.connect(g); o.start(t); o.stop(fim + r + 0.02); }
  g.connect(dest);
}
function sino(ctx, dest, t, f, dur, vol) {
  for (const [m, w] of [[1, 1], [2.01, 0.34], [3.98, 0.12]]) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * m;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * w, t + 0.005); g.gain.setTargetAtTime(0, t + 0.01, Math.max(0.12, dur * 0.45) / m);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur * 2.6 + 0.6);
  }
}
function metal(ctx, dest, t, f, dur, vol) {      // naipe de metais: serras com filtro que abre
  const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = 1.1;
  fl.frequency.setValueAtTime(500, t); fl.frequency.linearRampToValueAtTime(2600, t + 0.07); fl.frequency.linearRampToValueAtTime(1300, t + 0.07 + Math.max(0.1, dur * 0.6));
  fl.connect(dest);
  nota(ctx, fl, t, f, dur, { vol, a: 0.03, d: 0.1, s: 0.8, r: 0.14, des: [-7, 0, 7] });
  nota(ctx, fl, t, f / 2, dur, { vol: vol * 0.5, a: 0.03, d: 0.1, s: 0.8, r: 0.14, des: [0] });
}
function bumbo(ctx, dest, t, vol) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine';
  o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.11);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.3);
}
function chiado(m, dest, t, dur, vol, { tipo = 'highpass', freq = 7000, q = 0.7, ate = 0 } = {}) {
  const { ctx } = m, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = m.ruido; src.loop = true; f.type = tipo; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
  if (ate) f.frequency.exponentialRampToValueAtTime(ate, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f); f.connect(g); g.connect(dest); src.start(t, (t * 0.37) % 1.5); src.stop(t + dur + 0.02);
}
function palma(m, dest, t, vol) { chiado(m, dest, t, 0.15, vol, { tipo: 'bandpass', freq: 1700, q: 0.9 }); chiado(m, dest, t + 0.012, 0.1, vol * 0.6, { tipo: 'bandpass', freq: 2400, q: 1.2 }); }
function tique(ctx, dest, t, vol, agudo) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = agudo ? 2400 : 1800;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.03); o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.04);
}
function timpano(m, dest, t, f, vol) {
  const { ctx } = m, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine';
  o.frequency.setValueAtTime(f * 1.14, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.09);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.setTargetAtTime(0, t + 0.02, 0.42);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + 2.4);
  chiado(m, dest, t, 0.1, vol * 0.5, { tipo: 'lowpass', freq: 600 });
}
function subida(m, dest, t, dur, vol) {            // ruído que cresce (passagem, suspense)
  const { ctx } = m, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = m.ruido; src.loop = true; f.type = 'bandpass'; f.Q.value = 1.4;
  f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(7000, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.92); g.gain.linearRampToValueAtTime(0, t + dur);
  src.connect(f); f.connect(g); g.connect(dest); src.start(t); src.stop(t + dur + 0.02);
}

// ---------------- Harmonia ----------------
function grau(F, d) { const e = ESCALA[F.modo]; const o = Math.floor(d / 7); return e[((d % 7) + 7) % 7] + 12 * o; }
function acorde(F, d, base) {                      // tríade dobrada para dentro de uma oitava (vozes próximas)
  return [0, 2, 4].map((k) => base + (((grau(F, d + k) % 12) + 12) % 12));
}

// ---------------- Montagem de uma faixa ----------------
function montarFaixa(m, F, compassos) {
  const { ctx } = m, tempo = 60 / F.bpm, passo = tempo / 4, comp = tempo * 4;
  const cCordas = F.cordas && m.canal({ vol: F.cordas.vol, lp: F.cordas.grave ? 1500 : 3000, hp: 170, sala: 0.26, pan: -0.12 });
  const cBaixo = F.baixo && m.canal({ vol: F.baixo.vol, lp: 480, q: 1.6 });
  const cPad = F.pad && m.canal({ vol: F.pad.vol, lp: 1500, hp: 140, sala: 0.5 });
  const cArp = F.arp && m.canal({ vol: F.arp.vol, lp: 4200, hp: 250, sala: 0.22, eco: 0.34, pan: 0.2 });
  const cBat = m.canal({ vol: 0.8 }), cChim = m.canal({ vol: 0.22, sala: 0.06, pan: 0.15 }), cMot = F.motivo && m.canal({ vol: F.motivo.vol, sala: 0.42, eco: 0.2, hp: 200 });
  const cTimp = m.canal({ vol: 0.5, sala: 0.4 }), cTiq = m.canal({ vol: 0.16, sala: 0.12, pan: -0.2 });
  for (let c = 0; c < compassos; c++) {
    const t0 = c * comp, d = F.prog[c % F.prog.length], forca = (ch) => (ch === 'X' ? 1 : 0.68);
    const raiz = F.tom - 12 + (((grau(F, d) % 12) + 12) % 12), raizBaixo = raiz > F.tom - 12 + 8 ? raiz - 12 : raiz;
    if (cPad) {
      for (const n of acorde(F, d, F.tom + 12)) nota(ctx, cPad, t0, hz(n), comp - 0.05, { vol: 0.2, a: 0.5, d: 0.3, s: 0.85, r: 0.7, des: [-9, 9] });
      if (F.pad.bombear) for (let b = 0; b < 4; b++) { const tb = t0 + b * tempo; cPad.gain.setValueAtTime(F.pad.vol * 0.25, tb); cPad.gain.linearRampToValueAtTime(F.pad.vol, tb + tempo * 0.7); }
    }
    for (let p = 0; p < 16; p++) {
      const t = t0 + p * passo;
      if (cCordas && F.cordas.p[p] !== '.') {
        const base = F.cordas.grave ? F.tom : F.tom + 12, dur = F.cordas.p[(p + 1) % 16] === '.' ? passo * 1.5 : passo * 0.8;
        for (const n of acorde(F, d, base)) nota(ctx, cCordas, t, hz(n), dur, { vol: 0.2 * forca(F.cordas.p[p]), a: 0.012, d: 0.06, s: 0.7, r: 0.07, des: [-6, 6] });
      }
      if (cBaixo && F.baixo.p[p] !== '.') {
        const dur = F.baixo.longo ? comp * 0.9 : passo * 1.4, f = hz(raizBaixo);
        nota(ctx, cBaixo, t, f, dur, { vol: 0.5 * forca(F.baixo.p[p]), a: 0.006, d: F.baixo.longo ? 0.4 : 0.12, s: F.baixo.longo ? 0.7 : 0.35, r: 0.08, des: [0] });
        nota(ctx, cBaixo, t, f / 2, dur, { onda: 'sine', vol: 0.4 * forca(F.baixo.p[p]), a: 0.006, d: 0.15, s: 0.6, r: 0.08 });
      }
      if (cArp && F.arp.p[p] !== '.') {
        const ac = acorde(F, d, F.tom + 24), ordem = [0, 1, 2, 1, 0, 2, 1, 2], n = ac[ordem[(p >> 1) % 8 ^ (c & 1)] % 3] + ((p % 8) === 6 ? 12 : 0);
        nota(ctx, cArp, t, hz(n), passo * 0.9, { onda: F.arp.onda || 'triangle', vol: (F.arp.onda ? 0.14 : 0.3) * forca(F.arp.p[p]), a: 0.004, d: 0.14, s: 0.12, r: 0.1 });
      }
      if (F.bumbo && F.bumbo[p] !== '.') bumbo(ctx, cBat, t, 0.9 * forca(F.bumbo[p]));
      if (F.chim && F.chim[p] !== '.') chiado(m, cChim, t, 0.045, 0.8 * forca(F.chim[p]));
      if (F.palma && F.palma[p] !== '.') palma(m, cBat, t, 0.36 * forca(F.palma[p]));
      if (F.tique && F.tique[p] !== '.') tique(ctx, cTiq, t, forca(F.tique[p]), (p >> 1) % 2 === 0);
    }
    if (F.timp && c % F.timp === 0) timpano(m, cTimp, t0, hz(raizBaixo), 0.9);
    if (cMot && c % 2 === 0) {
      for (const [p, g, dur] of F.motivo.notas) {
        const t = t0 + p * passo, f = hz(F.tom + 24 + grau(F, g));
        if (F.motivo.inst === 'metal') metal(ctx, cMot, t, f / 2, dur * passo * 0.9, 0.34); else sino(ctx, cMot, t, f, dur * passo, 0.5);
      }
    }
  }
  return compassos * comp;
}

// ---------------- Vinhetas (toques curtos) ----------------
function montarVinheta(m, id) {
  const { ctx } = m, T = 0.05;
  const cMet = m.canal({ vol: 0.5, sala: 0.5 }), cSino = m.canal({ vol: 0.5, sala: 0.5, eco: 0.25 }), cBat = m.canal({ vol: 0.8, sala: 0.2 }), cCor = m.canal({ vol: 0.5, lp: 3200, hp: 170, sala: 0.35 });
  const ac = (c, t, ns, dur, vol = 0.3) => { for (const n of ns) metal(ctx, c, t, hz(n), dur, vol); };
  switch (id) {
    case 'v-abertura': {
      for (let i = 0; i < 12; i++) timpano(m, cBat, T + i * 0.075, hz(38), 0.18 + i * 0.05);
      [50, 57, 62, 65, 69, 74].forEach((n, i) => nota(ctx, cCor, T + i * 0.14, hz(n), 0.2, { vol: 0.28, a: 0.01, des: [-6, 6] }));
      subida(m, cBat, T, 0.9, 0.18);
      ac(cMet, T + 0.92, [50, 57, 62, 66, 69], 1.5, 0.3); timpano(m, cBat, T + 0.92, hz(38), 1); bumbo(ctx, cBat, T + 0.92, 0.9);
      [74, 78, 81].forEach((n, i) => sino(ctx, cSino, T + 1.3 + i * 0.16, hz(n), 0.9, 0.4));
      return 4.6;
    }
    case 'v-urgente': {
      for (let i = 0; i < 6; i++) { ac(cMet, T + i * 0.11, [60, 67], 0.07, 0.3); tique(ctx, cBat, T + i * 0.11, 0.5, true); }
      ac(cMet, T + 0.72, [48, 55, 60, 63, 67], 1.1, 0.32); timpano(m, cBat, T + 0.72, hz(36), 1); bumbo(ctx, cBat, T + 0.72, 1);
      return 3.2;
    }
    case 'v-passagem': { subida(m, cBat, T, 0.55, 0.3); sino(ctx, cSino, T + 0.55, hz(81), 0.7, 0.5); sino(ctx, cSino, T + 0.55, hz(76), 0.7, 0.3); bumbo(ctx, cBat, T + 0.55, 0.5); return 2.4; }
    case 'v-tweet': { [72, 76, 79].forEach((n, i) => sino(ctx, cSino, T + i * 0.07, hz(n), 0.35, 0.5)); return 1.6; }
    case 'v-notificacao': { sino(ctx, cSino, T, hz(79), 0.4, 0.55); sino(ctx, cSino, T + 0.16, hz(84), 0.6, 0.55); return 1.8; }
    case 'v-resultado': {
      for (let i = 0; i < 22; i++) palma(m, cBat, T + i * 0.055, 0.1 + i * 0.012);
      ac(cMet, T + 1.25, [55, 62, 67, 71, 74], 1.2, 0.3); bumbo(ctx, cBat, T + 1.25, 1); chiado(m, cBat, T + 1.25, 0.9, 0.3, { freq: 5000 });
      [79, 83, 86].forEach((n, i) => sino(ctx, cSino, T + 1.3 + i * 0.1, hz(n), 0.8, 0.4));
      return 4.2;
    }
    case 'v-suspense': {
      const cGrave = m.canal({ vol: 0.5, lp: 700, sala: 0.4 });
      nota(ctx, cGrave, T, hz(36), 3, { vol: 0.5, a: 1.6, d: 0.2, s: 1, r: 0.05, des: [-10, 10] });
      nota(ctx, cCor, T, hz(72), 3, { vol: 0.2, a: 2.2, d: 0.2, s: 1, r: 0.05, des: [-14, 14] }); nota(ctx, cCor, T, hz(73), 3, { vol: 0.16, a: 2.4, d: 0.2, s: 1, r: 0.05 });
      subida(m, cBat, T + 1, 2.05, 0.3); timpano(m, cBat, T + 3.08, hz(36), 1);
      return 5;
    }
    case 'v-boa': { [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => sino(ctx, cSino, T + i * 0.09, hz(n), 0.6, 0.45)); ac(cMet, T + 0.63, [60, 64, 67, 72], 0.9, 0.2); return 3.2; }
    case 'v-polemica': { ac(cMet, T, [46, 53, 58, 61], 0.24, 0.32); ac(cMet, T + 0.34, [45, 52, 57, 60], 1, 0.34); timpano(m, cBat, T + 0.34, hz(33), 1); return 3; }
    case 'v-encerramento': {
      [[81, 0], [77, 0.3], [74, 0.6], [69, 0.9], [74, 1.35]].forEach(([n, t]) => sino(ctx, cSino, T + t, hz(n), 1, 0.5));
      ac(cMet, T + 1.35, [50, 57, 62, 66, 69], 2.2, 0.26); timpano(m, cBat, T + 1.35, hz(38), 0.9);
      nota(ctx, cCor, T + 1.35, hz(62), 2.4, { vol: 0.2, a: 0.3, r: 1.2, des: [-8, 8] }); nota(ctx, cCor, T + 1.35, hz(66), 2.4, { vol: 0.16, a: 0.3, r: 1.2, des: [-8, 8] });
      return 6.2;
    }
    default: return 0;
  }
}

function medir(canais) {
  let pico = 0, soma = 0, n = 0;
  for (const d of canais) for (let i = 0; i < d.length; i++) { const v = d[i]; const a = v < 0 ? -v : v; if (a > pico) pico = a; soma += v * v; n++; }
  return { pico, rms: Math.sqrt(soma / Math.max(1, n)) };
}
const AOff = () => globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;

// Calcula a faixa (laço perfeito: a "cauda" do fim é somada ao começo). Devolve { canais, duracao, pico, rms }.
export async function renderizar(id) {
  const F = FAIXAS.find((f) => f.id === id), vinheta = !F;
  if (vinheta && !VINHETAS.some((v) => v.id === id)) throw new Error('faixa desconhecida: ' + id);
  const bpm = F ? F.bpm : 120;
  let dur, cauda = 3;
  if (F) dur = 8 * 4 * 60 / bpm;
  else { const sonda = criarMesa(new (AOff())(2, SR, SR), bpm); dur = montarVinheta(sonda, id); cauda = 0; }
  const quadros = Math.ceil((dur + cauda) * SR), off = new (AOff())(2, quadros, SR), mesa = criarMesa(off, bpm);
  if (F) montarFaixa(mesa, F, 8); else montarVinheta(mesa, id);
  const som = await off.startRendering(), n = Math.floor(dur * SR), canais = [];
  for (let c = 0; c < 2; c++) {
    const origem = som.getChannelData(c), d = new Float32Array(n); d.set(origem.subarray(0, n));
    if (F) for (let i = n; i < origem.length; i++) d[i - n] += origem[i];
    canais.push(d);
  }
  if (vinheta) for (const d of canais) { const k = Math.min(n, Math.floor(SR * 0.09)); for (let i = 0; i < k; i++) d[n - 1 - i] *= i / k; }   // fim sem estalo
  const m = medir(canais), g = Math.min(0.9 / Math.max(m.pico, 1e-6), (vinheta ? 0.2 : 0.14) / Math.max(m.rms, 1e-6));
  for (const d of canais) for (let i = 0; i < d.length; i++) d[i] *= g;
  return { canais, duracao: n / SR, pico: m.pico * g, rms: m.rms * g, laco: !!F };
}

// ---------------- Tocador ----------------
export class Tocador {
  constructor(aoMudar) {
    this.ctx = null; this.cache = new Map(); this.fonte = null; this.gFaixa = null;
    this.faixa = ''; this.vol = 0.35; this.volVinheta = 0.8; this.estado = 'parada'; this.pedido = 0; this.aoMudar = aoMudar || (() => {});
  }
  _definir(e) { if (this.estado !== e) { this.estado = e; this.aoMudar(e, this.faixa); } }
  _preparar() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC({ latencyHint: 'playback' });
    const lim = this.ctx.createDynamicsCompressor(); lim.threshold.value = -2; lim.ratio.value = 14; lim.attack.value = 0.003; lim.release.value = 0.12; lim.connect(this.ctx.destination);
    this.gMusica = this.ctx.createGain(); this.gMusica.gain.value = this.vol; this.gMusica.connect(lim);
    this.gDuck = this.ctx.createGain(); this.gDuck.connect(this.gMusica);
    this.gVinheta = this.ctx.createGain(); this.gVinheta.gain.value = this.volVinheta; this.gVinheta.connect(lim);
  }
  async _liberar() {
    this._preparar();
    if (this.ctx.state !== 'running') { try { await Promise.race([this.ctx.resume(), new Promise((r) => setTimeout(r, 600))]); } catch (e) {} }
    if (this.ctx.state === 'running') return true;
    if (!this._armado) {                       // o navegador só libera som depois de um toque na página
      this._armado = true;
      const solta = () => { this.ctx.resume().then(() => { if (this._depois) { const f = this._depois; this._depois = null; f(); } }).catch(() => {}); };
      for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, solta, { passive: true });
    }
    return false;
  }
  async _buffer(id) {
    if (this.cache.has(id)) return this.cache.get(id);
    const r = await renderizar(id), b = this.ctx.createBuffer(2, r.canais[0].length, SR);
    b.getChannelData(0).set(r.canais[0]); b.getChannelData(1).set(r.canais[1]);
    this.cache.set(id, b);
    if (this.cache.size > 6) { for (const k of this.cache.keys()) { if (k !== this.faixa && k !== id) { this.cache.delete(k); break; } } }
    return b;
  }
  volume(v) { this.vol = Math.min(1, Math.max(0, +v || 0)); if (this.gMusica) this.gMusica.gain.setTargetAtTime(this.vol, this.ctx.currentTime, 0.08); }
  volumeVinheta(v) { this.volVinheta = Math.min(1, Math.max(0, +v || 0)); if (this.gVinheta) this.gVinheta.gain.setTargetAtTime(this.volVinheta, this.ctx.currentTime, 0.05); }
  async tocar(id, suave = true) {
    if (!FAIXAS.some((f) => f.id === id)) return;
    if (this.faixa === id && (this.estado === 'tocando' || this.estado === 'preparando')) return;
    const meu = ++this.pedido; this.faixa = id;
    if (!(await this._liberar())) { this._depois = () => { this.estado = 'parada'; this.tocar(id, suave); }; this._definir('bloqueado'); return; }
    this.estado = ''; this._definir('preparando');
    let b; try { b = await this._buffer(id); } catch (e) { if (meu === this.pedido) this._definir('erro'); return; }
    if (meu !== this.pedido) return;
    const t = this.ctx.currentTime, tf = suave ? 1.4 : 0.05;
    this._soltar(tf);
    const fonte = this.ctx.createBufferSource(), g = this.ctx.createGain(); fonte.buffer = b; fonte.loop = true;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(1, t + tf);
    fonte.connect(g); g.connect(this.gDuck); fonte.start(t + 0.02);
    this.fonte = fonte; this.gFaixa = g; this._definir('tocando');
  }
  _soltar(tf) {
    if (!this.fonte) return;
    const t = this.ctx.currentTime, f = this.fonte, g = this.gFaixa; this.fonte = null; this.gFaixa = null;
    g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0.0001, t + tf);
    try { f.stop(t + tf + 0.05); } catch (e) {}
  }
  parar(suave = true) {
    this.pedido++; this._depois = null;
    if (this.ctx) this._soltar(suave ? 1.4 : 0.05);
    this._definir('parada');
  }
  async vinheta(id) {
    if (!VINHETAS.some((v) => v.id === id)) return;
    if (!(await this._liberar())) { this._depois = () => this.vinheta(id); this._definir('bloqueado'); return; }
    if (this.estado === 'bloqueado') this._definir('parada');
    let b; try { b = await this._buffer(id); } catch (e) { return; }
    const t = this.ctx.currentTime, fonte = this.ctx.createBufferSource(); fonte.buffer = b; fonte.connect(this.gVinheta); fonte.start(t + 0.02);
    // a música abaixa enquanto a vinheta toca
    const d = this.gDuck.gain; d.cancelScheduledValues(t); d.setValueAtTime(d.value, t); d.linearRampToValueAtTime(0.3, t + 0.12);
    d.setValueAtTime(0.3, t + Math.max(0.3, b.duration - 0.9)); d.linearRampToValueAtTime(1, t + b.duration + 0.4);
  }
}
