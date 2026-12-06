// Radar X — sinalização e conexão de vídeo entre a câmera (iPhone) e o programa (notebook).
// O vídeo vai direto de um aparelho para o outro (WebRTC). O canal de sinalização só
// serve para os dois se encontrarem: Supabase Realtime, ou BroadcastChannel no modo local.

const CFG = window.RADARX || {};
const params = new URLSearchParams(location.search);

export function lerSala() {
  return (params.get('sala') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
}

export function novaSala() {
  const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  const r = new Uint8Array(6);
  crypto.getRandomValues(r);
  for (const n of r) s += letras[n % letras.length];
  return s;
}

export function tipoDeSinal() {
  if (params.get('sinal') === 'local') return 'local';
  if (CFG.supabaseUrl && CFG.supabaseChave && window.supabase) return 'supabase';
  return 'local';
}

// Canal de mensagens pequenas entre as duas páginas.
export function criarCanal(sala, aoReceber, aoMudarEstado) {
  const tipo = tipoDeSinal();
  const nome = 'radarx-' + sala;
  if (tipo === 'local') {
    const bc = new BroadcastChannel(nome);
    bc.onmessage = (e) => aoReceber(e.data);
    setTimeout(() => aoMudarEstado && aoMudarEstado('aberto'), 0);
    return { tipo, enviar: (m) => bc.postMessage(m), fechar: () => bc.close() };
  }
  const cliente = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseChave, {
    auth: { persistSession: false, autoRefreshToken: false },
    realtime: { params: { eventsPerSecond: 30 } },
  });
  const canal = cliente.channel(nome, { config: { broadcast: { self: false, ack: true } } });
  let aberto = false, enviando = false;
  const fila = [];
  canal.on('broadcast', { event: 's' }, (m) => aoReceber(m.payload));
  canal.subscribe((estado) => {
    aberto = estado === 'SUBSCRIBED';
    aoMudarEstado && aoMudarEstado(aberto ? 'aberto' : 'fechado:' + estado);
    if (aberto) drenar();
  });
  // Sinalização WebRTC não pode descartar ofertas, respostas ou candidatos ICE.
  // Envia em sequência com confirmação do Realtime e conserva mensagens durante reconexões.
  async function drenar() {
    if (enviando || !aberto) return;
    enviando = true;
    try {
      while (aberto && fila.length) {
        const item = fila[0];
        let status = 'error';
        try { status = await canal.send({ type: 'broadcast', event: 's', payload: item.msg }); } catch (e) {}
        if (status === 'ok') fila.shift();
        else {
          aoMudarEstado && aoMudarEstado('envio:' + status);
          setTimeout(drenar, 750);
          break;
        }
      }
    } finally {
      enviando = false;
    }
  }
  return {
    tipo,
    enviar: (m) => {
      if (fila.length >= 500) {
        // Descarta primeiro apenas mensagens de presença; nunca negociações ICE/SDP.
        const i = fila.findIndex((x) => x.msg.t === 'ola');
        if (i >= 0) fila.splice(i, 1);
        else return;
      }
      fila.push({ msg: m });
      drenar();
    },
    fechar: () => cliente.removeChannel(canal),
  };
}

function preferirH264(transceptor) {
  // H.264 costuma ter codificação por hardware no iPhone e decodificação por hardware no notebook.
  try {
    const caps = RTCRtpSender.getCapabilities && RTCRtpSender.getCapabilities('video');
    if (!caps || !transceptor.setCodecPreferences) return;
    const h264 = caps.codecs.filter((c) => /h264/i.test(c.mimeType));
    const resto = caps.codecs.filter((c) => !/h264/i.test(c.mimeType));
    if (h264.length) transceptor.setCodecPreferences([...h264, ...resto]);
  } catch (e) { /* segue com o padrão do navegador */ }
}

// ----- Lado da CÂMERA: oferece o vídeo quando o programa avisa que está pronto. -----
export function conectarComoCamera({ sala, obterTrilhas, aoEstado, aoMensagem }) {
  let pc = null, dados = null, sid = null, inicio = 0, senderVideo = null, senderAudio = null;
  // ICE pode chegar pelo Supabase antes da oferta/resposta. Guardamos candidatos
  // até existir uma descrição remota, em vez de descartá-los silenciosamente.
  let candidatosPendentes = [];
  const canal = criarCanal(sala, receber, (e) => aoEstado('sinal', e));

  function fecharPc() {
    if (dados) { try { dados.close(); } catch (e) {} dados = null; }
    if (pc) { try { pc.close(); } catch (e) {} pc = null; }
    senderVideo = null; senderAudio = null;
  }

  async function iniciar() {
    fecharPc();
    sid = Math.random().toString(36).slice(2, 10);
    inicio = Date.now();
    const meuSid = sid;
    pc = new RTCPeerConnection({ iceServers: CFG.ice || [] });
    const meuPc = pc;
    dados = pc.createDataChannel('radarx', { ordered: true });
    dados.onopen = () => aoEstado('dados', 'aberto');
    dados.onmessage = (e) => { try { aoMensagem(JSON.parse(e.data)); } catch (err) {} };
    const { video, audio } = obterTrilhas();
    if (video) {
      const tr = pc.addTransceiver(video, { direction: 'sendonly' });
      senderVideo = tr.sender;
      preferirH264(tr);
      try { video.contentHint = 'motion'; } catch (e) {}
    }
    if (audio) senderAudio = pc.addTransceiver(audio, { direction: 'sendonly' }).sender;
    pc.onicecandidate = (e) => { if (e.candidate) canal.enviar({ t: 'gelo', de: 'camera', sid: meuSid, c: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => {
      if (meuPc !== pc) return;
      aoEstado('video', pc.connectionState);
      if (pc.connectionState === 'connected') ajustarEnvio();
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') fecharPc();
    };
    const oferta = await pc.createOffer();
    await pc.setLocalDescription(oferta);
    canal.enviar({ t: 'oferta', sid: meuSid, sdp: pc.localDescription.sdp });
    aoEstado('video', 'chamando');
  }

  let taxa = (CFG.video && CFG.video.bitrateMax) || 5000000;
  async function ajustarEnvio() {
    if (!senderVideo) return;
    try {
      const p = senderVideo.getParameters();
      if (!p.encodings || !p.encodings.length) p.encodings = [{}];
      p.degradationPreference = 'maintain-resolution';   // com a rede apertada, prefere perder quadros a borrar a imagem
      p.encodings[0].maxBitrate = taxa;
      p.encodings[0].maxFramerate = (CFG.video && CFG.video.fps) || 30;
      await senderVideo.setParameters(p);
    } catch (e) { /* alguns navegadores recusam; não é essencial */ }
  }

  async function receber(m) {
    if (!m || !m.t) return;
    if (m.t === 'pronto') {
      // Não reinicie uma negociação só porque levou mais de 8 s.
      // Em redes móveis/Wi-Fi com ICE lento, isso derrubava a conexão antes de conectar.
      const ocupado = pc && !['failed', 'closed'].includes(pc.connectionState);
      if (!ocupado) { try { await iniciar(); } catch (e) { aoEstado('erro', String(e.message || e)); } }
    } else if (m.t === 'resposta' && pc && m.sid === sid) {
      try {
        await pc.setRemoteDescription({ type: 'answer', sdp: m.sdp });
        const fila = candidatosPendentes.splice(0);
        for (const c of fila) { try { await pc.addIceCandidate(c); } catch (e) {} }
      } catch (e) { aoEstado('erro', String(e.message || e)); }
    } else if (m.t === 'gelo' && m.de === 'programa' && m.sid === sid) {
      if (!pc || !pc.remoteDescription) candidatosPendentes.push(m.c);
      else { try { await pc.addIceCandidate(m.c); } catch (e) {} }
    }
  }

  canal.enviar({ t: 'ola', de: 'camera' });
  const aviso = setInterval(() => { if (!pc || pc.connectionState !== 'connected') canal.enviar({ t: 'ola', de: 'camera' }); }, 3000);

  return {
    tipoSinal: canal.tipo,
    enviar: (obj) => { if (dados && dados.readyState === 'open') { try { dados.send(JSON.stringify(obj)); } catch (e) {} } },
    taxaDeVideo: (bps) => { taxa = bps; return ajustarEnvio(); },
    trocarVideo: async (trilha) => { if (senderVideo) { try { await senderVideo.replaceTrack(trilha); } catch (e) {} } },
    trocarAudio: async (trilha) => { if (senderAudio && trilha) { try { await senderAudio.replaceTrack(trilha); } catch (e) {} } },
    estatisticas: async () => (pc ? pc.getStats() : null),
    fechar: () => { clearInterval(aviso); fecharPc(); canal.fechar(); },
  };
}

// ----- Lado do PROGRAMA: avisa que está pronto e responde à oferta da câmera. -----
export function conectarComoPrograma({ sala, aoFluxo, aoEstado, aoMensagem }) {
  let pc = null, dados = null, sid = null;
  let candidatosAntesDaOferta = [];
  const canal = criarCanal(sala, receber, (e) => aoEstado('sinal', e));

  function fecharPc() {
    if (pc) { try { pc.close(); } catch (e) {} pc = null; }
    dados = null;
  }
  const conectado = () => pc && pc.connectionState === 'connected';
  const avisar = () => { if (!conectado()) canal.enviar({ t: 'pronto', de: 'programa' }); };

  async function receber(m) {
    if (!m || !m.t) return;
    if (m.t === 'ola') { avisar(); return; }
    if (m.t === 'oferta') {
      fecharPc();
      sid = m.sid;
      pc = new RTCPeerConnection({ iceServers: CFG.ice || [] });
      const meuPc = pc;
      const fluxo = new MediaStream();
      pc.ontrack = (e) => { fluxo.addTrack(e.track); aoFluxo(fluxo, e.track); };
      pc.ondatachannel = (e) => {
        dados = e.channel;
        dados.onopen = () => aoEstado('dados', 'aberto');
        dados.onmessage = (ev) => { try { aoMensagem(JSON.parse(ev.data)); } catch (err) {} };
        if (dados.readyState === 'open') aoEstado('dados', 'aberto');
      };
      pc.onicecandidate = (e) => { if (e.candidate) canal.enviar({ t: 'gelo', de: 'programa', sid: m.sid, c: e.candidate.toJSON() }); };
      pc.onconnectionstatechange = () => {
        if (meuPc !== pc) return;
        aoEstado('video', pc.connectionState);
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') { fecharPc(); avisar(); }
      };
      try {
        await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp });
        const fila = candidatosAntesDaOferta.filter((x) => x.sid === m.sid);
        candidatosAntesDaOferta = candidatosAntesDaOferta.filter((x) => x.sid !== m.sid);
        for (const item of fila) { try { await pc.addIceCandidate(item.c); } catch (e) {} }
        const resp = await pc.createAnswer();
        await pc.setLocalDescription(resp);
        canal.enviar({ t: 'resposta', sid: m.sid, sdp: pc.localDescription.sdp });
      } catch (e) { aoEstado('erro', String(e.message || e)); }
    } else if (m.t === 'gelo' && m.de === 'camera') {
      if (!pc || !pc.remoteDescription || m.sid !== sid) {
        if (candidatosAntesDaOferta.length < 100) candidatosAntesDaOferta.push({ sid: m.sid, c: m.c });
      } else { try { await pc.addIceCandidate(m.c); } catch (e) {} }
    }
  }

  avisar();
  const aviso = setInterval(avisar, 2500);

  return {
    tipoSinal: canal.tipo,
    enviar: (obj) => { if (dados && dados.readyState === 'open') { try { dados.send(JSON.stringify(obj)); } catch (e) {} } },
    estatisticas: async () => (pc ? pc.getStats() : null),
    fechar: () => { clearInterval(aviso); fecharPc(); canal.fechar(); },
  };
}
