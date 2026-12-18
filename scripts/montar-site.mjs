// Monta o site para o GitHub Pages na pasta _site.
// Roda sozinho no GitHub (ver .github/workflows/publicar.yml), a cada poucas horas e a cada mudança.
// 1. Copia os arquivos do site.
// 2. Lê a planilha dos autores e, para cada edição publicada:
//    - guarda uma cópia do PDF em pdf/ID.pdf (o leitor com páginas virando precisa do PDF no próprio site);
//    - cria a página edicao/N/ com a capa e o título da edição na prévia do WhatsApp.
import { promises as fs } from 'node:fs';
import path from 'node:path';

const SHEET = '1cJzm6-WRaHJM1LKZkfmHax-S49CUmhuwlcnds74qnkc';
const CSV = `https://docs.google.com/spreadsheets/d/${SHEET}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent('Edições')}`;
const SRC = path.resolve(process.argv[2] || '.');
const OUT = path.resolve(process.argv[3] || '_site');
// Endereço do site, ex.: https://usuario.github.io/revista (vem do GitHub)
const SITE = (process.env.SITE_URL || 'http://localhost:8000').replace(/\/$/, '');
const BASE = (new URL(SITE).pathname.replace(/\/?$/, '/'));
const COPY = ['index.html', 'favicon.png', 'apple-touch-icon.png', 'avatar.png', 'logo.png', 'compartilhar.png', 'fonts', 'lib'];

const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const driveId = u => { const m = String(u || '').match(/\/d\/([A-Za-z0-9_-]{10,})|[?&]id=([A-Za-z0-9_-]{10,})/); return m ? (m[1] || m[2]) : ''; };

function parseCSV(t) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c == '"') { if (t[i + 1] == '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c == '"') q = true; else if (c == ',') { row.push(f); f = ''; }
    else if (c == '\n' || c == '\r') { if (c == '\r' && t[i + 1] == '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}

async function editions() {
  const text = process.env.CSV_FILE ? await fs.readFile(process.env.CSV_FILE, 'utf8') : await (await fetch(CSV)).text();
  const rows = parseCSV(text).filter(x => x.some(c => c.trim()));
  const h = rows.shift() || [];
  const col = k => h.findIndex(x => norm(x).startsWith(k));
  const C = { num: col('numero'), tit: col('titulo'), res: col('resumo'), pdf: col('link do pdf'), capa: col('link da imagem'), pub: col('publicar') };
  const out = [];
  for (const row of rows) {
    const g = i => (i < 0 ? '' : (row[i] || '').trim());
    const n = parseInt(g(C.num));
    if (n > 0 && norm(g(C.pub)) === 'sim') out.push({ numero: n, titulo: g(C.tit), resumo: g(C.res), pdf: driveId(g(C.pdf)), img: driveId(g(C.capa)) || driveId(g(C.pdf)) });
  }
  return out;
}

async function baixar(url, destino, tipo) {
  const r = await fetch(url, { redirect: 'follow' });
  const ct = r.headers.get('content-type') || '';
  if (!r.ok || !tipo.test(ct)) throw new Error(`${r.status} ${ct}`);
  await fs.writeFile(destino, Buffer.from(await r.arrayBuffer()));
}

// Miniatura JPEG leve da capa (o WhatsApp só mostra imagens de até uns 300 KB)
async function baixarCapa(id, destino) {
  const base = `https://drive.google.com/thumbnail?id=${id}&sz=w600`;
  try {
    const r = await fetch(base, { redirect: 'manual' });
    const loc = r.headers.get('location');
    if (loc && /googleusercontent\.com/.test(loc)) {
      const jpg = /=[^=/]*$/.test(loc) ? loc.replace(/=[^=/]*$/, '=w600-rj') : loc + '=w600-rj';
      return await baixar(jpg, destino, /jpe?g/);
    }
  } catch { /* tenta do jeito simples abaixo */ }
  await baixar(base, destino, /image\//);
}

function paginaEdicao(html, ed, temCapa) {
  const title = `Edição ${ed.numero}: ${ed.titulo}`;
  const desc = ed.resumo ? (ed.resumo.length > 200 ? ed.resumo.slice(0, 197) + '...' : ed.resumo) : 'Revista PET-Saúde Clima, GAT 02 – Baturité. Leia online.';
  const tags = [
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(desc)}">`,
    `<meta property="og:url" content="${esc(`${SITE}/edicao/${ed.numero}/`)}">`,
  ];
  if (temCapa) {
    tags.push(`<meta property="og:image" content="${esc(`${SITE}/capa/${ed.numero}.jpg`)}">`, '<meta property="og:image:type" content="image/jpeg">');
    html = html.replace(/<meta property="og:image(:width|:height)?"[^>]*>\n?/g, '');
  }
  html = html.replace(/<meta property="og:(title|description)"[^>]*>\n?/g, '');
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)} · Revista PET-Saúde Clima</title>`);
  return html.replace('</head>', tags.join('\n') + '\n</head>');
}

await fs.rm(OUT, { recursive: true, force: true });
await fs.mkdir(OUT, { recursive: true });
for (const f of COPY) await fs.cp(path.join(SRC, f), path.join(OUT, f), { recursive: true });

// endereço base do site (o GitHub publica em /nome-do-repositório/)
let index = await fs.readFile(path.join(SRC, 'index.html'), 'utf8');
index = index.replace('<base href="/">', `<base href="${BASE}">`);
await fs.writeFile(path.join(OUT, 'index.html'), index);
await fs.writeFile(path.join(OUT, '404.html'), index); // links /edicao/N de edições ainda sem página
await fs.writeFile(path.join(OUT, '.nojekyll'), '');

let eds = [];
try { eds = await editions(); } catch (e) { console.log('Não consegui ler a planilha:', e.message); }
console.log(`Edições publicadas na planilha: ${eds.length}`);
await fs.mkdir(path.join(OUT, 'pdf'), { recursive: true });
await fs.mkdir(path.join(OUT, 'capa'), { recursive: true });
for (const ed of eds) {
  if (ed.pdf) {
    try { await baixar(`https://drive.usercontent.google.com/download?id=${ed.pdf}&export=download&confirm=t`, path.join(OUT, 'pdf', ed.pdf + '.pdf'), /pdf|octet-stream/); console.log(`Edição ${ed.numero}: PDF ok`); }
    catch (e) { console.log(`Edição ${ed.numero}: PDF não baixou (${e.message}). Confira se o PDF está como "qualquer pessoa com o link".`); }
  }
  let temCapa = false;
  if (ed.img) {
    try { await baixarCapa(ed.img, path.join(OUT, 'capa', ed.numero + '.jpg')); temCapa = true; }
    catch (e) { console.log(`Edição ${ed.numero}: capa não baixou (${e.message}); a prévia usa a imagem geral.`); }
  }
  await fs.mkdir(path.join(OUT, 'edicao', String(ed.numero)), { recursive: true });
  await fs.writeFile(path.join(OUT, 'edicao', String(ed.numero), 'index.html'), paginaEdicao(index, ed, temCapa));
}
console.log('Site montado em', OUT);
