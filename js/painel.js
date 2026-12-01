// Radar X — painel de controle. Edita o estado da sala, envia ao programa em tempo
// real (canal) e guarda no Supabase. Entra pelo link secreto: ?painel=<chave do painel>.
import { criarCanal } from './sinal.js';
import { FAIXAS, VINHETAS, Tocador } from './musica.js';
import { QUADROS, completar, aplicarQuadro, porcentagens, criarSala, abrirPainel, gravarEstado, gravarMidia, reduzirImagem, buscarTweet, buscarNoticias, buscarTendencias, gravarFotos } from './estado.js';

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
  for (const [id, chave, nome] of [['qEnquete', 'enquete', 'Enquete'], ['qTweet', 'tweet', 'Tweet'], ['qAssuntos', 'assuntos', 'Assuntos']]) {
    $(id).textContent = E.mostra[chave] ? `${nome} no ar — tirar` : `Mostrar ${nome.toLowerCase()}`; $(id).classList.toggle('noar', !!E.mostra[chave]);
  }
  avisoMarca(); if ($('muLista').children.length) desenharMusica();
  desenharOpcoes();
}
function avisoMarca() {
  $('tdTirar').hidden = !E.mostra.assuntos;
  $('marcaMsg').textContent = E.midias.marca ? (E.estilo.marca === 'png' ? 'Sua logo está na tela.' : 'Sua logo está guardada. Escolha “Minha logo” para usar.') : (E.estilo.marca === 'png' ? 'Nenhum PNG enviado ainda: a tela mostra o radar simples.' : '');
}

// ---------------- Enviar e salvar ----------------
let tEnvio = 0, tSalvar = 0, salvando = false, pendente = false;
function mudou() {
  avisoMarca(); musicaAqui();
  for (const [id, chave, nome] of [['qEnquete', 'enquete', 'Enquete'], ['qTweet', 'tweet', 'Tweet'], ['qAssuntos', 'assuntos', 'Assuntos']]) { $(id).textContent = E.mostra[chave] ? `${nome} no ar — tirar` : `Mostrar ${nome.toLowerCase()}`; $(id).classList.toggle('noar', !!E.mostra[chave]); }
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
        if (nome === 'tweet_imagem') E.tweet.imagemUrl = ''; if (nome === 'tweet_avatar') E.tweet.avatarUrl = '';
        if (nome === 'marca') E.estilo.marca = 'png';          // logo enviada já entra no ar
        E.midias[nome] = Date.now(); preencher(); mudou();
      } catch (e) { chip('cSalvo', 'Imagem não enviada: ' + String(e.message || e).slice(0, 40), 'ruim'); }
      el.value = '';
    };
  });
  document.querySelectorAll('[data-rm]').forEach((b) => {
    b.onclick = async () => {
      const nome = b.dataset.rm;
      if (nome === 'tweet_imagem') E.tweet.imagemUrl = ''; if (nome === 'tweet_avatar') E.tweet.avatarUrl = '';
      try { await gravarMidia(chavePainel, nome, ''); E.midias[nome] = 0; if (nome === 'marca' && E.estilo.marca === 'png') E.estilo.marca = 'simples'; preencher(); mudou(); }
      catch (e) { chip('cSalvo', 'Não removeu: ' + String(e.message || e).slice(0, 40), 'ruim'); }
    };
  });
}

// ---------------- Tweet por link e notícias (funções Python no servidor) ----------------
function ligarServidor() {
  $('qEnquete').onclick = () => { E.mostra.enquete = !E.mostra.enquete; preencher(); mudou(); };
  $('qTweet').onclick = () => { E.mostra.tweet = !E.mostra.tweet; preencher(); mudou(); };
  const buscar = async () => {
    const link = $('twLink').value.trim(); if (!link) return;
    $('twBuscar').disabled = true; $('twMsg').textContent = 'Buscando o tweet…';
    try {
      const r = await buscarTweet(link);
      if (!r.ok) throw new Error(r.erro || 'sem resposta');
      const t = r.tweet;
      Object.assign(E.tweet, { nome: t.nome, usuario: t.usuario, verificado: !!t.verificado, texto: t.texto, tempo: '', criado: t.criado || '',
        respostas: t.respostas || '', reposts: t.reposts || '', curtidas: t.curtidas || '', link: t.link || link, avatarUrl: t.avatar || '', imagemUrl: t.imagem || '' });
      E.mostra.tweet = true; preencher(); mudou();
      $('twMsg').textContent = 'Tweet de ' + (t.usuario || t.nome) + ' na tela.' + (t.video ? ' É um vídeo: a tela mostra a capa.' : '') + (r.aviso ? ' ' + r.aviso : '');
      $('twLink').value = '';
    } catch (e) { $('twMsg').textContent = String(e.message || e); }
    $('twBuscar').disabled = false;
  };
  $('twBuscar').onclick = buscar;
  $('twLink').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') buscar(); });

  let noticias = [];
  $('ntBuscar').onclick = async () => {
    $('ntBuscar').disabled = true; $('ntMsg').textContent = 'Buscando manchetes…';
    try {
      const r = await buscarNoticias(); noticias = r.noticias || [];
      const hora = (iso) => (iso ? new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '');
      $('ntLista').innerHTML = noticias.map((n, i) => `<label><input type="checkbox" data-n="${i}" ${i < 8 ? 'checked' : ''}><span></span></label>`).join('');
      $('ntLista').querySelectorAll('label').forEach((l, i) => { const sp = l.querySelector('span'); sp.textContent = noticias[i].titulo + ' '; const sm = document.createElement('small'); sm.textContent = `${noticias[i].fonte} · ${hora(noticias[i].publicado)}`; sp.appendChild(sm); });
      const falhas = (r.fontes || []).filter((f) => f.estado !== 'ok').map((f) => f.fonte);
      $('ntMsg').textContent = `${noticias.length} manchetes encontradas.` + (falhas.length ? ' Sem resposta de: ' + falhas.join(', ') + '.' : '') + ' Marque as que vão ao ar.';
      $('ntUsar').hidden = !noticias.length;
    } catch (e) { $('ntMsg').textContent = 'Não consegui buscar as notícias: ' + (e.message || e); }
    $('ntBuscar').disabled = false;
  };
  $('ntUsar').onclick = () => {
    const sel = [...$('ntLista').querySelectorAll('input:checked')].map((c) => noticias[+c.dataset.n]).filter(Boolean);
    if (!sel.length) return;
    E.ticker.itens = sel.map((n) => `${n.titulo} (${n.fonte})`); E.mostra.ticker = true; preencher(); mudou();
    $('ntMsg').textContent = `${sel.length} manchetes no ticker.`;
  };
}

// ---------------- Tendências do X ----------------
function ligarTendencias() {
  let dados = null;
  const hora = (iso) => (iso ? new Date(iso).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }) : '—');
  const MV = (i) => (i.tipo === 'novo' ? 'NOVO' : i.tipo === 'sobe' ? '▲' + i.delta : i.tipo === 'desce' ? '▼' + Math.abs(i.delta) : '=');
  function desenhar(antiga) {
    if (!dados) return;
    const r = dados.resumo || {};
    $('tdResumo').innerHTML = [['Entradas', r.entradas], ['Saídas', r.saidas], ['Subidas', r.subidas], ['Quedas', r.quedas], ['Estáveis', r.estaveis]].map(([n, v]) => `<span class="chip">${n}: ${v ?? 0}</span>`).join('') + (antiga ? '<span class="chip ruim">captura antiga</span>' : '');
    const cx = $('tdLista'); cx.innerHTML = '';
    dados.atual.itens.forEach((i, n) => {
      const d = document.createElement('div'); d.className = 'td';
      d.innerHTML = `<input type="checkbox" data-n="${n}" ${n < 5 ? 'checked' : ''} aria-label="Mostrar na tela"><b>${i.pos}</b><span class="mv ${i.tipo}">${MV(i)}</span><span class="nm"></span><small></small><a target="_blank" rel="noopener">ver no X</a><button class="sec mini" data-tarja="${n}">tarja</button>`;
      d.querySelector('.nm').textContent = i.nome;
      d.querySelector('small').textContent = [i.volume_rotulo, i.persistencia > 1 ? i.persistencia + ' fotos' : ''].filter(Boolean).join(' · ');
      d.querySelector('a').href = 'https://x.com/search?q=' + encodeURIComponent(i.nome) + '&f=live';
      cx.appendChild(d);
    });
    $('tdTela').hidden = false; $('tdAjustes').hidden = false;
  }
  try { dados = JSON.parse(localStorage.getItem('rx.tendencias') || 'null'); } catch (e) {}
  if (dados) { desenhar(true); $('tdMsg').textContent = `Última captura guardada neste aparelho: fotografia das ${hora(dados.atual.quando)}. Toque em ATUALIZAR AGORA para ler de novo.`; }

  $('tdAtualizar').onclick = async () => {
    $('tdAtualizar').disabled = true; $('tdMsg').textContent = 'Lendo o Trends24…';
    try {
      const r = await buscarTendencias();
      if (!r.ok) throw new Error(r.erro || 'sem resposta');
      dados = { atual: r.atual, anterior: r.anterior, resumo: r.resumo, saidas: r.saidas, coletado_em: r.coletado_em };
      try { localStorage.setItem('rx.tendencias', JSON.stringify(dados)); } catch (e) {}
      desenhar(false);
      $('tdMsg').textContent = `Fotografia das ${hora(r.atual.quando)}, comparada com a das ${hora(r.anterior && r.anterior.quando)} (horário de Brasília). ${r.fotografias} fotografias lidas.`;
      gravarFotos(chavePainel, r).then((g) => { $('tdMsg').textContent += ` Histórico: ${g.novas} nova(s), ${g.no_historico} guardadas.`; })
        .catch((e) => { $('tdMsg').textContent += ' Não guardei no histórico: ' + String(e.message || e).slice(0, 60); });
    } catch (e) {
      $('tdMsg').textContent = 'A coleta falhou: ' + String(e.message || e) + (dados ? ' Abaixo continua a última captura válida, que é antiga.' : '');
      if (dados) desenhar(true);
      gravarFotos(chavePainel, null, String(e.message || e)).catch(() => {});
    }
    $('tdAtualizar').disabled = false;
  };
  $('tdTela').onclick = () => {
    const sel = [...$('tdLista').querySelectorAll('input:checked')].map((c) => dados.atual.itens[+c.dataset.n]).filter(Boolean).slice(0, 8);
    if (!sel.length) return;
    E.assuntos.itens = sel.map((i) => ({ nome: i.nome, tipo: i.tipo })); E.mostra.assuntos = true; preencher(); mudou();
  };
  $('tdLista').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-tarja]'); if (!b) return;
    E.tarja.titulo = dados.atual.itens[+b.dataset.tarja].nome; E.mostra.tarja = true; preencher(); mudou();
  });
  $('tdTirar').onclick = () => { E.mostra.assuntos = false; preencher(); mudou(); };
  $('qAssuntos').onclick = () => {
    if (!E.assuntos.itens.length) { $('tdMsg').textContent = 'Toque em ATUALIZAR AGORA e depois em “Mostrar os marcados na tela”.'; return; }
    E.mostra.assuntos = !E.mostra.assuntos; preencher(); mudou();
  };
}

// ---------------- Música e vinhetas ----------------
// "No ar" muda o estado (o programa toca); "Ouvir" toca só aqui, para escolher antes de pôr na live.
let ouvinte = null, ouvindo = '', musicaPrograma = null;
function nomeFaixa(id) { const f = FAIXAS.find((x) => x.id === id); return f ? f.nome : id; }
function desenharMusica() {
  const mu = E.musica;
  $('muTocar').textContent = mu.tocando ? '■ Parar a música' : '▶ Tocar “' + nomeFaixa(mu.faixa) + '”'; $('muTocar').classList.toggle('noar', !!mu.tocando);
  if (document.activeElement !== $('muVol')) $('muVol').value = Math.round(mu.volume * 100);
  $('muVolTxt').textContent = Math.round(mu.volume * 100) + '%';
  document.querySelectorAll('#muLista .mu').forEach((l) => {
    l.classList.toggle('sel', l.dataset.id === mu.faixa); l.classList.toggle('noar', mu.tocando && l.dataset.id === mu.faixa);
    l.querySelector('[data-ouvir]').textContent = ouvindo === l.dataset.id ? 'Parar' : 'Ouvir';
    l.querySelector('[data-ar]').textContent = mu.tocando && l.dataset.id === mu.faixa ? 'Tirar' : 'No ar';
  });
  const st = mu.aqui ? (aquiTocador ? aquiTocador.estado : '') : musicaPrograma && musicaPrograma.estado;
  $('muMsg').textContent = !mu.tocando ? (ouvindo ? 'Ouvindo “' + nomeFaixa(ouvindo) + '” só neste aparelho. Nada disso está na live.' : 'Música parada. Escolha uma faixa e toque em “No ar”.')
    : st === 'tocando' ? (mu.aqui ? 'Tocando por este aparelho: “' : 'No ar: “') + nomeFaixa(mu.faixa) + '” em ' + Math.round(mu.volume * 100) + '%.'
    : st === 'preparando' ? 'Preparando “' + nomeFaixa(mu.faixa) + '”…'
    : st === 'bloqueado' ? 'O navegador do programa bloqueou o som. Clique uma vez na tela do programa (ou na fonte “Link”, em Interagir) para liberar.'
    : st === 'erro' ? 'O programa não conseguiu preparar essa faixa. Tente outra.'
    : 'Pedido enviado: aguardando o programa responder.';
}
// Saída alternativa: a música da live toca neste aparelho (para o LIVE Studio captar o som do computador).
let aquiTocador = null;
function musicaAqui() {
  const mu = E.musica;
  if (!mu.aqui) { if (aquiTocador && aquiTocador.estado !== 'parada') aquiTocador.parar(mu.suave !== false); return; }
  if (!aquiTocador) aquiTocador = new Tocador(() => desenharMusica());
  aquiTocador.volume(mu.volume); aquiTocador.volumeVinheta(mu.vinheta);
  if (mu.tocando) aquiTocador.tocar(mu.faixa, mu.suave !== false); else if (aquiTocador.estado !== 'parada') aquiTocador.parar(mu.suave !== false);
}
function ligarMusica() {
  $('muLista').innerHTML = FAIXAS.map((f) => `<div class="mu" data-id="${f.id}"><div class="tx"><b>${f.nome}</b><small>${f.clima} · ${f.bpm} bpm</small></div><button class="sec mini" data-ouvir="1">Ouvir</button><button class="mini" data-ar="1">No ar</button></div>`).join('');
  $('muVinhetas').innerHTML = VINHETAS.map((v) => `<button class="sec" data-vin="${v.id}">${v.nome}</button>`).join('');
  const aoAr = (id) => { E.musica.faixa = id; E.musica.tocando = true; pararOuvir(); desenharMusica(); mudou(); };
  const pararOuvir = () => { if (ouvinte && ouvindo) ouvinte.parar(false); ouvindo = ''; };
  $('muLista').onclick = (ev) => {
    const l = ev.target.closest('.mu'); if (!l || ev.target.tagName !== 'BUTTON') return; const id = l.dataset.id;
    if (ev.target.dataset.ar) { if (E.musica.tocando && E.musica.faixa === id) { E.musica.tocando = false; desenharMusica(); mudou(); } else aoAr(id); }
    else {
      if (!ouvinte) ouvinte = new Tocador(() => desenharMusica());
      if (ouvindo === id) pararOuvir(); else { ouvindo = id; ouvinte.volume(Math.max(0.15, E.musica.volume)); ouvinte.tocar(id, false); }
      desenharMusica();
    }
  };
  $('muTocar').onclick = () => { E.musica.tocando = !E.musica.tocando; if (E.musica.tocando) pararOuvir(); desenharMusica(); mudou(); };
  const pular = (d) => { const i = FAIXAS.findIndex((f) => f.id === E.musica.faixa); E.musica.faixa = FAIXAS[(i + d + FAIXAS.length) % FAIXAS.length].id; desenharMusica(); mudou(); };
  $('muAnt').onclick = () => pular(-1); $('muProx').onclick = () => pular(1);
  const vol = (v) => { E.musica.volume = Math.min(1, Math.max(0, v)); if (ouvinte) ouvinte.volume(Math.max(0.15, E.musica.volume)); desenharMusica(); mudou(); };
  $('muVol').oninput = () => vol(+$('muVol').value / 100);
  document.querySelectorAll('[data-vol]').forEach((b) => { b.onclick = () => vol(+b.dataset.vol / 100); });
  $('muMenos').onclick = () => vol(E.musica.volume - 0.05); $('muMais').onclick = () => vol(E.musica.volume + 0.05);
  $('muVinhetas').onclick = (ev) => {
    const b = ev.target.closest('[data-vin]'); if (!b) return;
    if ($('muVinOuvir').checked) { if (!ouvinte) ouvinte = new Tocador(() => desenharMusica()); ouvinte.volumeVinheta(E.musica.vinheta); ouvinte.vinheta(b.dataset.vin); }
    else if (E.musica.aqui) { musicaAqui(); if (aquiTocador) aquiTocador.vinheta(b.dataset.vin); }
    else if (canal) canal.enviar({ t: 'vinheta', id: b.dataset.vin });
  };
  $('imgPadrao').onclick = () => { Object.assign(E.camera, { nitidez: 0.3, brilho: 0, contraste: 1.04, saturacao: 1.08 }); preencher(); mudou(); };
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
    $('camMsg').textContent = cam && m.iphone && m.iphone.w ? `iPhone enviando ${m.iphone.w} × ${m.iphone.h}` : '';
    const antes = musicaPrograma && musicaPrograma.estado; musicaPrograma = m.musica || null; if ((musicaPrograma && musicaPrograma.estado) !== antes) desenharMusica();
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
  ligarEnquete(); ligarMidias(); ligarServidor(); ligarTendencias(); ligarMusica(); preencher();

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
