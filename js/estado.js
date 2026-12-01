// Radar X — estado da tela (o que o painel decide e o programa mostra).
// Fica guardado no Supabase e chega ao programa em tempo real pelo canal da sala.
// Acesso por link secreto: "chave" lê (programa, câmera); "chave do painel" grava.

const CFG = window.RADARX || {};
const params = new URLSearchParams(location.search);
export const LOCAL = params.get('sinal') === 'local' || !(CFG.supabaseUrl && CFG.supabaseChave && window.supabase);

export const MIDIAS = ['fundo', 'tweet_imagem', 'tweet_avatar', 'noticia_imagem', 'marca'];

export const PADRAO = {
  v: 5,
  quadro: 'tweet',
  estilo: { cabecalho: 'esq', enquete: 'escura', tweet: 'coluna', tarja: 'caixa', rodape: 'globo', marca: 'simples', marcaTam: 1 },
  mostra: { cabecalho: true, aovivo: false, espectadores: false, enquete: false, assuntos: false, tweet: true, tarja: true, ticker: true, rodape: true, noticia: false, autor: true },
  nome: { l1: 'Nome do', l2: 'Programa', lema: 'O assunto do momento, no momento', sub: '' },
  publico: '',
  tarja: { aba: 'INFORMAÇÃO • TENDÊNCIA • DEBATE', titulo: 'Novidades, tendências\ne o que está bombando agora!', sub: 'Fique por dentro de tudo o que acontece na rede.' },
  ticker: { rotulo: 'ÚLTIMAS NOTÍCIAS:', itens: ['Exemplo de manchete curta para o ticker', 'Segunda manchete de exemplo passa em seguida', 'Edite estas manchetes no painel'] },
  enquete: { pergunta: 'Você acredita que a IA vai melhorar nossas vidas?', opcoes: [{ t: 'Sim', v: 78 }, { t: 'Não', v: 22 }], aberta: true, total: false, y: 200 },
  tweet: {
    aba: 'Destaque do Momento', minuto: 'Minuto', minutoTexto: 'O assunto que está movimentando a rede',
    nome: 'Marina Lopes', usuario: '@marinalopes', tempo: '2 min', verificado: true,
    texto: 'Exemplo de publicação. Cole o link de um tweet no painel e este cartão mostra o post real, inteiro. 💙',
    respostas: '324', reposts: '781', curtidas: '4,8 mil',
    link: '', criado: '', avatarUrl: '', imagemUrl: '',
  },
  assuntos: { titulo: 'Assuntos do momento', itens: [], y: 560 },
  noticia: { rotulo: 'Destaque do Momento', titulo: 'Exemplo de notícia em destaque para o quadro de abertura', fonte: 'Fonte: exemplo' },
  camera: { recorte: 'iphone', borda: 0.22, auto: true, travado: false, tamanho: 0.9, topo: 0.085, horiz: 0,
    qualidade: 'padrao', nitidez: 0.3, brilho: 0, contraste: 1.04, saturacao: 1.08 },
  musica: { faixa: 'plantao', tocando: false, volume: 0.35, suave: true, vinheta: 0.8, aqui: false },
  // margens de segurança: o aplicativo do TikTok cobre o alto e o pé da tela com os botões dele
  tela: { topo: 30, base: 150, lat: 28 },
  midias: { fundo: 0, tweet_imagem: 0, tweet_avatar: 0, noticia_imagem: 0, marca: 0 },
  medidor: false,
};

// Quadros prontos, um para cada imagem de referência.
export const QUADROS = {
  abertura: { nome: 'Abertura', estilo: { enquete: 'clara', tarja: 'faixa', rodape: 'lema' }, mostra: { tweet: false, tarja: true, ticker: true, rodape: true, noticia: true }, enqueteY: 420 },
  destaque: { nome: 'Destaque', estilo: { enquete: 'escura', tweet: 'coluna', rodape: 'lema' }, mostra: { tweet: true, tarja: false, ticker: true, rodape: true, noticia: false }, enqueteY: 360 },
  tweet: { nome: 'Tweet + tarja', estilo: { enquete: 'escura', tweet: 'coluna', tarja: 'caixa', rodape: 'globo' }, mostra: { tweet: true, tarja: true, ticker: true, rodape: true, noticia: false }, enqueteY: 200 },
  minuto: { nome: 'Minuto', estilo: { enquete: 'escura', tweet: 'minuto', rodape: 'globo' }, mostra: { tweet: true, tarja: false, ticker: true, rodape: false, noticia: false }, enqueteY: 210 },
  camera: { nome: 'Só câmera', estilo: {}, mostra: { tweet: false, tarja: false, ticker: false, rodape: false, noticia: false }, enqueteY: null },
};

export const clonar = (o) => JSON.parse(JSON.stringify(o));
function fundir(base, extra) {
  if (Array.isArray(base)) return Array.isArray(extra) ? extra : base;
  if (base && typeof base === 'object') {
    const r = {};
    for (const k of Object.keys(base)) r[k] = extra && k in extra ? fundir(base[k], extra[k]) : base[k];
    return r;
  }
  return extra === undefined || extra === null ? base : extra;
}
// Completa um estado vindo do banco com os campos padrão que faltarem.
export function completar(e) {
  const r = fundir(clonar(PADRAO), e && typeof e === 'object' ? e : {});
  if (e && e.v && e.v < 5) { r.tela.topo = PADRAO.tela.topo; if (e.v >= 4) r.v = 5; }   // logo e nome de volta ao alto da tela
  if (e && e.v && e.v < 4) {      // salas antigas: cabeçalho no formato do PDF (nome em duas linhas)
    if (e.v < 3) { r.mostra.aovivo = false; r.mostra.enquete = false; r.nome = { ...PADRAO.nome }; }
    if (r.nome.l1 === 'Radar' && r.nome.l2 === 'X') { r.nome.l1 = PADRAO.nome.l1; r.nome.l2 = PADRAO.nome.l2; }
    r.v = 5; r.estilo.cabecalho = 'esq';
  }
  return r;
}

// "há quanto tempo" no formato curto usado no cartão: 45 s, 12 min, 3 h, 5 d, ou a data.
export function tempoRelativo(iso, agora = Date.now()) {
  const t = Date.parse(iso); if (!t) return '';
  const s = Math.max(0, (agora - t) / 1000);
  if (s < 60) return Math.floor(s) + ' s';
  if (s < 3600) return Math.floor(s / 60) + ' min';
  if (s < 86400) return Math.floor(s / 3600) + ' h';
  if (s < 7 * 86400) return Math.floor(s / 86400) + ' d';
  return new Date(t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: new Date(t).getFullYear() === new Date(agora).getFullYear() ? undefined : 'numeric' });
}

// ---------------- Funções do servidor (Python no Vercel) ----------------
export async function buscarTweet(link) {
  if (LOCAL) return { ok: true, fonte: 'exemplo', tweet: { id: '1', link, nome: 'Conta de Exemplo', usuario: '@exemplo', verificado: true, avatar: '', texto: 'Tweet de exemplo do modo local, lido a partir do link colado.', criado: new Date(Date.now() - 7200000).toISOString(), respostas: '12', reposts: '34', curtidas: '5,6 mil', imagem: '', video: false } };
  const r = await fetch('api/tweet?url=' + encodeURIComponent(link));
  return r.json();
}
export async function buscarNoticias() {
  if (LOCAL) return { ok: true, fontes: [], noticias: [1, 2, 3, 4].map((n) => ({ titulo: 'Manchete de exemplo número ' + n, fonte: 'Exemplo', link: '', publicado: new Date().toISOString() })) };
  const r = await fetch('api/noticias');
  return r.json();
}

export function aplicarQuadro(e, id) {
  const q = QUADROS[id]; if (!q) return e;
  e.quadro = id;
  Object.assign(e.estilo, q.estilo); Object.assign(e.mostra, q.mostra);
  if (q.enqueteY !== null) e.enquete.y = q.enqueteY;
  return e;
}

export function porcentagens(opcoes) {
  const total = opcoes.reduce((s, o) => s + Math.max(0, +o.v || 0), 0);
  if (!total) return { total: 0, pct: opcoes.map(() => 0) };
  const bruto = opcoes.map((o) => (Math.max(0, +o.v || 0) * 100) / total);
  const pct = bruto.map(Math.floor);
  let falta = 100 - pct.reduce((s, x) => s + x, 0);
  const ordem = bruto.map((b, i) => [b - Math.floor(b), i]).sort((a, b) => b[0] - a[0]);
  for (let i = 0; falta > 0 && i < ordem.length; i++, falta--) pct[ordem[i][1]]++;
  return { total, pct };
}

// ---------------- Armazenamento: Supabase, ou navegador no modo local ----------------
let cli = null;
async function rpc(nome, args) {
  if (!cli) cli = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseChave, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await cli.rpc(nome, args);
  if (error) throw new Error(error.message);
  return data;
}
const L = {
  ler(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } },
  gravar(k, v) { localStorage.setItem(k, JSON.stringify(v)); },
};
function aleatorio(n, letras) { const r = new Uint8Array(n); crypto.getRandomValues(r); return Array.from(r, (x) => letras[x % letras.length]).join(''); }

export async function criarSala() {
  if (!LOCAL) return rpc('radarx_sala_criar', {});
  const chave = aleatorio(12, 'ABCDEF0123456789'), chave_painel = aleatorio(32, 'abcdef0123456789');
  L.gravar('rx.sala.' + chave_painel, { chave, estado: {} }); L.gravar('rx.chave.' + chave, chave_painel);
  return { chave, chave_painel };
}
export async function abrirPainel(chavePainel) {
  if (!LOCAL) return rpc('radarx_sala_abrir', { p_chave_painel: chavePainel });
  return L.ler('rx.sala.' + chavePainel);
}
export async function lerEstado(chave) {
  if (!LOCAL) return rpc('radarx_sala_ler', { p_chave: chave });
  const p = L.ler('rx.chave.' + chave); return p ? L.ler('rx.sala.' + p) : null;
}
export async function gravarEstado(chavePainel, estado) {
  if (!LOCAL) return rpc('radarx_sala_gravar', { p_chave_painel: chavePainel, p_estado: estado });
  const s = L.ler('rx.sala.' + chavePainel); if (!s) throw new Error('painel não encontrado');
  s.estado = estado; L.gravar('rx.sala.' + chavePainel, s); return new Date().toISOString();
}
export async function gravarMidia(chavePainel, nome, dados) {
  if (!LOCAL) return rpc('radarx_midia_gravar', { p_chave_painel: chavePainel, p_nome: nome, p_dados: dados || '' });
  const s = L.ler('rx.sala.' + chavePainel); if (!s) throw new Error('painel não encontrado');
  if (dados) L.gravar('rx.midia.' + s.chave + '.' + nome, dados); else localStorage.removeItem('rx.midia.' + s.chave + '.' + nome);
  return new Date().toISOString();
}
export async function lerMidia(chave, nome) {
  if (!LOCAL) return rpc('radarx_midia_ler', { p_chave: chave, p_nome: nome });
  return L.ler('rx.midia.' + chave + '.' + nome);
}

// Reduz uma imagem escolhida no aparelho e devolve como data URL (JPEG).
export function reduzirImagem(arquivo, larguraMax, alturaMax, cobrir = false, qualidade = 0.85, tipo = 'image/jpeg') {
  return new Promise((ok, erro) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      if (cobrir) {
        c.width = larguraMax; c.height = alturaMax;
        const s = Math.max(larguraMax / img.width, alturaMax / img.height), w = img.width * s, h = img.height * s;
        c.getContext('2d').drawImage(img, (larguraMax - w) / 2, (alturaMax - h) / 2, w, h);
      } else {
        const s = Math.min(1, larguraMax / img.width, alturaMax / img.height);
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      }
      URL.revokeObjectURL(img.src);
      ok(c.toDataURL(tipo, qualidade));
    };
    img.onerror = () => erro(new Error('Não consegui abrir essa imagem.'));
    img.src = URL.createObjectURL(arquivo);
  });
}

// Tendências do X: uma leitura do Trends24 por chamada (função Python no servidor).
export async function buscarTendencias() {
  if (LOCAL) {
    const nomes = ['Assunto Um', '#HashtagDois', 'Tema Três', 'Quarto Tópico', 'Quinto Nome', 'Sexto Assunto', 'Sétimo'];
    const tipos = ['sobe', 'novo', 'desce', 'igual', 'sobe', 'desce', 'novo'];
    const itens = nomes.map((nome, i) => ({ pos: i + 1, nome, volume: i === 0 ? 91527 : null, volume_rotulo: i === 0 ? '92K' : '', link: '', anterior: tipos[i] === 'novo' ? null : i + 2, delta: tipos[i] === 'novo' ? null : tipos[i] === 'sobe' ? 2 : tipos[i] === 'desce' ? -1 : 0, tipo: tipos[i], persistencia: i + 1 }));
    const agora = new Date().toISOString();
    return { ok: true, fonte: 'exemplo', leitor: 'local', coletado_em: agora, fotografias: 2, atual: { quando: agora, itens }, anterior: { quando: new Date(Date.now() - 3600000).toISOString() }, resumo: { entradas: 2, saidas: 1, subidas: 2, quedas: 2, estaveis: 1 }, saidas: [{ nome: 'Saiu Daqui', pos: 9 }], blocos: [] };
  }
  const r = await fetch('api/tendencias');
  return r.json();
}
// Guarda no histórico só as fotografias que ainda não estavam lá.
export async function gravarFotos(chavePainel, r, erro = null) {
  if (LOCAL) return { fotografias: 0, novas: 0, no_historico: 0 };
  return rpc('radarx_fotos_gravar', { p_chave_painel: chavePainel, p_fonte: (r && r.fonte) || 'trends24_br', p_leitor: (r && r.leitor) || '', p_blocos: (r && r.blocos) || [], p_erro: erro });
}
