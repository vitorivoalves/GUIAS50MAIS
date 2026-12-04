// Area do comprador GUIAS50MAIS
// Cloudflare Worker + R2 (arquivos privados) + KV (links com validade).
// Bindings esperados: ARQUIVOS (R2), LINKS (KV), ADMIN_KEY (segredo).

const PRODUTOS = {
  'tai-chi': {
    nome: 'Tai Chi na Cadeira',
    arquivos: [
      { r2: 'taichi-guia.pdf', nome: 'Tai Chi na Cadeira - Programa de 28 dias.pdf', titulo: 'E-book completo', sub: 'PDF, tamanho A4, 47 páginas' },
      { r2: 'taichi-bonus1-carta.pdf', nome: 'Bonus 1 - Tai Chi na Cadeira (tamanho Carta).pdf', titulo: 'Bônus 1: tamanho Carta', sub: 'o mesmo e-book, para impressora comum' },
      { r2: 'taichi-bonus2-planejador.pdf', nome: 'Bonus 2 - Planejador para imprimir.pdf', titulo: 'Bônus 2: planejador para imprimir', sub: 'rotinas, calendário e autoavaliação' },
    ],
  },
  'celular': {
    nome: 'Celular sem Medo',
    arquivos: [
      { r2: 'celular-guia.pdf', nome: 'Celular sem Medo - Guia completo.pdf', titulo: 'E-book completo', sub: 'PDF, tamanho A4, 26 páginas ilustradas' },
      { r2: 'celular-bonus1-carta.pdf', nome: 'Bonus 1 - Celular sem Medo (tamanho Carta).pdf', titulo: 'Bônus 1: tamanho Carta', sub: 'o mesmo e-book, para impressora comum' },
      { r2: 'celular-bonus2-kit.pdf', nome: 'Bonus 2 - Kit para imprimir.pdf', titulo: 'Bônus 2: kit para imprimir', sub: 'cartaz, checklist e cartão de emergência' },
    ],
  },
  'aposentadoria': {
    nome: 'Aposentadoria Protegida',
    arquivos: [
      { r2: 'aposentadoria-guia.pdf', nome: 'Aposentadoria Protegida - Guia completo.pdf', titulo: 'E-book completo', sub: 'PDF, tamanho A4, 23 páginas ilustradas' },
      { r2: 'aposentadoria-bonus1-carta.pdf', nome: 'Bonus 1 - Aposentadoria Protegida (tamanho Carta).pdf', titulo: 'Bônus 1: tamanho Carta', sub: 'o mesmo e-book, para impressora comum' },
      { r2: 'aposentadoria-bonus2-planilha.xlsx', nome: 'Bonus 2 - Orcamento do Aposentado.xlsx', titulo: 'Bônus 2: planilha Orçamento do Aposentado', sub: 'abre no Excel, no Google Planilhas ou no celular' },
    ],
  },
};

const DIAS_PADRAO = 30;
const TIPOS = { pdf: 'application/pdf', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };

export default {
  async fetch(req, env) {
    try {
      return await rotear(req, env);
    } catch (err) {
      return pagina('Erro', '<h1>Algo deu errado</h1><p>Tente de novo em alguns minutos. Se continuar, responda no chat do seu pedido no Mercado Livre.</p>', 500);
    }
  },
};

async function rotear(req, env) {
  const url = new URL(req.url);
  const partes = url.pathname.split('/').filter(Boolean);

  if (url.pathname === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n', { headers: { 'content-type': 'text/plain' } });
  if (partes.length === 0) return pagina('GUIAS50MAIS', '<div class="k">GUIAS50MAIS</div><h1>Área do comprador</h1><p>Para baixar seus arquivos, use o link que veio na mensagem do seu pedido.</p>');
  if (partes[0] === 'admin' && partes.length === 1) return painel();
  if (partes[0] === 'api') return api(req, env, partes.slice(1));
  if (partes[0] === 'd' && partes.length === 2) return paginaComprador(env, partes[1]);
  if (partes[0] === 'd' && partes.length === 3) return baixar(env, partes[1], partes[2]);
  return pagina('Página não encontrada', '<h1>Página não encontrada</h1><p>Confira se o link foi copiado inteiro.</p>', 404);
}

// ---------- comprador ----------

async function lerLink(env, token) {
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) return null;
  const v = await env.LINKS.get('t:' + token, 'json');
  if (!v || v.exp * 1000 < Date.now()) return null;
  return v;
}

function expirado() {
  return pagina('Link expirado', `<div class="k">Área do comprador</div><h1>Este link expirou ou não existe</h1>
<p>Os links de download valem por um tempo limitado depois da compra.</p>
<div class="box">Comprou e precisa baixar de novo? Responda no chat do seu pedido no Mercado Livre que enviamos um link novo.</div>`, 410);
}

async function paginaComprador(env, token) {
  const link = await lerLink(env, token);
  if (!link) return expirado();
  const prod = PRODUTOS[link.p];
  if (!prod) return expirado();
  const ate = new Date(link.exp * 1000).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  const botoes = prod.arquivos.map((a, i) =>
    `<a class="b" href="/d/${token}/${i + 1}">Baixar ${esc(a.titulo)}<span>${esc(a.sub)}</span></a>`).join('');
  const temPlanilha = prod.arquivos.some(a => a.r2.endsWith('.xlsx'));
  return pagina(`${prod.nome} - Área do comprador`, `<div class="k">Área do comprador</div><h1>${esc(prod.nome)}</h1>
<p>Obrigado pela compra! Toque em cada botão para baixar os seus arquivos.</p>${botoes}
<div class="box"><b>Este link vale até ${ate}.</b> Baixe e guarde os arquivos no seu aparelho: depois dessa data, eles continuam com você.</div>
<h2>Como abrir</h2><ol><li>Depois de tocar no botão, o arquivo vai para a pasta <b>Downloads</b> (ou "Arquivos") do celular ou do computador.</li>
<li>Os arquivos PDF abrem no próprio celular. Para ler maior, afaste dois dedos na tela.</li>
${temPlanilha ? '<li>A planilha abre no Excel, no Google Planilhas ou no app de planilhas do celular.</li>' : ''}
<li>Para imprimir, use o arquivo em tamanho Carta se a sua impressora for comum.</li></ol>`);
}

async function baixar(env, token, n) {
  const link = await lerLink(env, token);
  if (!link) return expirado();
  const prod = PRODUTOS[link.p];
  const arq = prod && prod.arquivos[Number(n) - 1];
  if (!arq) return pagina('Arquivo não encontrado', '<h1>Arquivo não encontrado</h1>', 404);
  const obj = await env.ARQUIVOS.get(arq.r2);
  if (!obj) return pagina('Arquivo indisponível', '<h1>Arquivo indisponível</h1><p>Responda no chat do seu pedido no Mercado Livre que resolvemos.</p>', 404);
  const ext = arq.r2.split('.').pop();
  const ascii = arq.nome.normalize('NFD').replace(/[^\x20-\x7E]/g, '').replace(/"/g, '');
  return new Response(obj.body, {
    headers: {
      'content-type': TIPOS[ext] || 'application/octet-stream',
      'content-length': String(obj.size),
      'content-disposition': `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(arq.nome)}`,
      'cache-control': 'private, no-store',
      'x-robots-tag': 'noindex, nofollow',
    },
  });
}

// ---------- API do painel ----------

function autorizado(req, env) {
  const enviado = req.headers.get('x-admin-key') || '';
  const certo = env.ADMIN_KEY || '';
  if (!certo || enviado.length !== certo.length) return false;
  let dif = 0;
  for (let i = 0; i < certo.length; i++) dif |= enviado.charCodeAt(i) ^ certo.charCodeAt(i);
  return dif === 0;
}

function json(dados, status = 200) {
  return new Response(JSON.stringify(dados), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}

function novoToken() {
  const b = crypto.getRandomValues(new Uint8Array(18));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function api(req, env, partes) {
  if (!autorizado(req, env)) return json({ erro: 'Chave de acesso inválida' }, 401);
  const rota = partes[0];

  if (rota === 'produtos' && req.method === 'GET') {
    return json(Object.entries(PRODUTOS).map(([id, p]) => ({ id, nome: p.nome, planilha: p.arquivos.some(a => a.r2.endsWith('.xlsx')) })));
  }

  if (rota === 'links' && req.method === 'POST') {
    const corpo = await req.json().catch(() => ({}));
    if (!PRODUTOS[corpo.produto]) return json({ erro: 'Produto inválido' }, 400);
    const dias = Math.min(Math.max(parseInt(corpo.dias, 10) || DIAS_PADRAO, 1), 365);
    const pedido = String(corpo.pedido || '').slice(0, 60);
    const agora = Math.floor(Date.now() / 1000);
    const exp = agora + dias * 86400;
    const token = novoToken();
    const dados = { p: corpo.produto, pedido, criado: agora, exp };
    await env.LINKS.put('t:' + token, JSON.stringify(dados), { expiration: exp, metadata: dados });
    const url = new URL(req.url);
    return json({ token, url: `${url.origin}/d/${token}`, ...dados });
  }

  if (rota === 'links' && req.method === 'GET') {
    const lista = [];
    let cursor;
    do {
      const r = await env.LINKS.list({ prefix: 't:', cursor });
      for (const k of r.keys) lista.push({ token: k.name.slice(2), ...(k.metadata || {}) });
      cursor = r.list_complete ? undefined : r.cursor;
    } while (cursor);
    lista.sort((a, b) => (b.criado || 0) - (a.criado || 0));
    return json(lista);
  }

  if (rota === 'links' && partes[1] && req.method === 'DELETE') {
    await env.LINKS.delete('t:' + partes[1]);
    return json({ ok: true });
  }

  return json({ erro: 'Rota não encontrada' }, 404);
}

// ---------- HTML ----------

const CSS = `*{box-sizing:border-box}body{margin:0;font-family:Verdana,Arial,sans-serif;font-size:21px;line-height:1.5;color:#1D1D1B;background:#FBF8F2}
main{max-width:760px;margin:0 auto;padding:28px 20px 60px}.k{color:#A44A23;font-weight:700;letter-spacing:2px;font-size:15px;text-transform:uppercase}
h1{font-family:Georgia,serif;color:#1F3A30;font-size:36px;line-height:1.15;margin:6px 0 14px}h2{font-family:Georgia,serif;color:#1F3A30;font-size:27px;margin:34px 0 10px}
a.b{display:block;background:#1F3A30;color:#fff;text-decoration:none;border-radius:14px;padding:18px 22px;margin:14px 0;font-weight:700;font-size:22px}
a.b span{display:block;font-weight:400;font-size:17px;color:#D9E4DE;margin-top:2px}a.b:focus,a.b:hover{background:#A44A23}
.box{background:#F1EADF;border-radius:14px;padding:16px 20px;margin:18px 0}ol li{margin:8px 0}footer{margin-top:40px;font-size:15px;color:#5A574F}`;

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function pagina(titulo, corpo, status = 200) {
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive"><title>${esc(titulo)}</title><style>${CSS}</style></head><body><main>${corpo}
<footer>GUIAS50MAIS · Material de uso pessoal, protegido pela Lei 9.610/98. Não compartilhe este link.</footer></main></body></html>`;
  return new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } });
}

function painel() {
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Painel de links - GUIAS50MAIS</title><style>
*{box-sizing:border-box}body{margin:0;font-family:Arial,sans-serif;font-size:16px;color:#1D1D1B;background:#FBF8F2}main{max-width:900px;margin:0 auto;padding:20px}
h1{font-family:Georgia,serif;color:#1F3A30}label{display:block;font-weight:700;margin:12px 0 4px}input,select,textarea{width:100%;padding:10px;font-size:16px;border:1px solid #bbb;border-radius:8px}
button{background:#1F3A30;color:#fff;border:0;border-radius:8px;padding:11px 18px;font-size:16px;font-weight:700;cursor:pointer;margin-top:12px}button.sec{background:#fff;color:#1F3A30;border:1px solid #1F3A30}button.del{background:#A44A23;padding:6px 10px;font-size:13px;margin:0}
.card{background:#fff;border-radius:12px;padding:16px 18px;margin:16px 0;box-shadow:0 1px 4px rgba(0,0,0,.08)}table{width:100%;border-collapse:collapse;font-size:14px}td,th{border-bottom:1px solid #ddd;padding:8px 6px;text-align:left;vertical-align:top}
.muted{color:#666;font-size:13px}.erro{color:#A44A23;font-weight:700}.row{display:flex;gap:12px}.row>div{flex:1}code{word-break:break-all}
</style></head><body><main>
<h1>Painel de links</h1>
<div class="card" id="login"><label>Chave de acesso</label><input id="chave" type="password" autocomplete="current-password"><button onclick="entrar()">Entrar</button><p class="muted">A chave fica salva só neste navegador.</p><p class="erro" id="erroLogin"></p></div>
<div id="app" hidden>
 <div class="card"><h2 style="margin-top:0">Novo link</h2>
  <div class="row"><div><label>Produto</label><select id="produto"></select></div><div><label>Validade (dias)</label><input id="dias" type="number" value="${DIAS_PADRAO}" min="1" max="365"></div></div>
  <label>Número do pedido no Mercado Livre (opcional)</label><input id="pedido" placeholder="ex.: 2000012345678901">
  <button onclick="gerar()">Gerar link</button>
  <div id="resultado" hidden><label>Mensagem pronta para o chat do pedido</label><textarea id="msg" rows="9"></textarea><button class="sec" onclick="copiar()">Copiar mensagem</button> <span id="copiado" class="muted"></span></div>
 </div>
 <div class="card"><h2 style="margin-top:0">Links ativos</h2><table><thead><tr><th>Produto</th><th>Pedido</th><th>Criado</th><th>Vale até</th><th>Link</th><th></th></tr></thead><tbody id="lista"></tbody></table>
 <button class="sec" onclick="sair()">Sair</button></div>
</div>
<script>
let chave = '';
try { chave = localStorage.getItem('g50k') || ''; } catch (e) {}
let nomes = {}, planilha = {};
const dt = s => new Date(s * 1000).toLocaleDateString('pt-BR');
async function chamar(metodo, caminho, corpo) {
  const r = await fetch('/api/' + caminho, { method: metodo, headers: { 'x-admin-key': chave, 'content-type': 'application/json' }, body: corpo ? JSON.stringify(corpo) : undefined });
  const d = await r.json();
  if (r.status === 401) { sair(); throw new Error(d.erro); }
  if (!r.ok) throw new Error(d.erro || 'Erro');
  return d;
}
async function entrar() {
  chave = document.getElementById('chave').value.trim() || chave;
  try {
    const ps = await chamar('GET', 'produtos');
    try { localStorage.setItem('g50k', chave); } catch (e) {}
    document.getElementById('produto').innerHTML = ps.map(p => '<option value="' + p.id + '">' + p.nome + '</option>').join('');
    ps.forEach(p => { nomes[p.id] = p.nome; planilha[p.id] = p.planilha; });
    document.getElementById('login').hidden = true; document.getElementById('app').hidden = false;
    listar();
  } catch (e) { document.getElementById('erroLogin').textContent = 'Chave inválida.'; }
}
function sair() { try { localStorage.removeItem('g50k'); } catch (e) {} chave = ''; document.getElementById('app').hidden = true; document.getElementById('login').hidden = false; }
async function gerar() {
  const d = await chamar('POST', 'links', { produto: produto.value, dias: dias.value, pedido: pedido.value });
  const intro = planilha[d.p] ? 'Os PDFs estão anexados nesta conversa. A planilha (Bônus 2) e todos os arquivos estão no link abaixo, que vale até ' : 'Seus arquivos estão anexados nesta conversa. Se preferir, baixe tudo pelo link abaixo, que vale até ';
  msg.value = 'Olá! Obrigado pela compra do ' + nomes[d.p] + '.\\n\\n' + intro + dt(d.exp) + ':\\n' + d.url + '\\n\\nBaixe e guarde os arquivos no seu aparelho. Se tiver qualquer dificuldade, é só responder aqui. Quando puder, sua avaliação no Mercado Livre ajuda muito.\\n\\nGUIAS50MAIS';
  resultado.hidden = false; copiado.textContent = ''; listar();
}
async function copiar() { try { await navigator.clipboard.writeText(msg.value); copiado.textContent = 'Copiado.'; } catch (e) { msg.select(); copiado.textContent = 'Selecione e copie manualmente.'; } }
async function listar() {
  const ls = await chamar('GET', 'links');
  lista.innerHTML = ls.length ? ls.map(l => '<tr><td>' + (nomes[l.p] || l.p) + '</td><td>' + (l.pedido || '-') + '</td><td>' + dt(l.criado) + '</td><td>' + dt(l.exp) + '</td><td><code>/d/' + l.token + '</code></td><td><button class="del" onclick="cancelar(\\'' + l.token + '\\')">Cancelar</button></td></tr>').join('') : '<tr><td colspan="6" class="muted">Nenhum link ativo.</td></tr>';
}
async function cancelar(t) { await chamar('DELETE', 'links/' + t); listar(); }
if (chave) entrar();
</script></main></body></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } });
}
