// Radar X — configuração pública do sistema.
// Só entram aqui valores públicos. Nunca coloque chave "service_role" neste arquivo.
window.RADARX = {
  versao: 'etapa3-2026-11-30',

  // Sinalização entre o iPhone e o notebook (Supabase Realtime).
  // Projeto "radar-x" (região São Paulo), criado em 30/11/2026. Chave PUBLICÁVEL: pode
  // ficar em página pública. Se ficarem vazias, só o modo "tudo neste computador" funciona.
  supabaseUrl: 'https://conwgtvsmbfhhqwihzdf.supabase.co',
  supabaseChave: 'sb_publishable_nrSFNNurBbGkmc5GYC1kmA_uf7gc09K',

  // Servidores STUN públicos, usados para o iPhone e o notebook se encontrarem na rede.
  ice: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }],

  // Limites do vídeo enviado pelo iPhone.
  video: { larguraMax: 720, alturaMax: 1280, fps: 30, bitrateMax: 5000000 },
};
