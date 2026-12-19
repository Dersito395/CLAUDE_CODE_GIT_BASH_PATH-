// Mapa da planta: pinos de cômodos e equipamentos, coloridos pelo status.
import { icon, equipIcon } from './icons.js';
import { comodoInfo, equipInfo, STATUS } from './catalogo.js';
import { esc } from './ui.js';

export function htmlMapa(D, av, imgAttr, { editavel = false, sel = null } = {}) {
  if (!imgAttr) return '';
  let pinos = '';
  for (const m of D.comodos) {
    const st = av?.porComodo[m.id]?.status || 'cinza';
    if (m.pino) {
      pinos += `<div class="pino ${st} ${sel === 'c:' + m.id ? 'sel' : ''}" data-pino="c:${m.id}" style="left:${m.pino.x}%;top:${m.pino.y}%">
        <div class="bola">${icon(m.tipo)}</div><div class="rot">${esc(m.nome || comodoInfo(m.tipo).nome)}</div></div>`;
    }
    for (const e of m.equipamentos || []) {
      if (!e.pino) continue;
      const se = av?.itens[e.id]?.status || 'cinza';
      pinos += `<div class="pino eqp ${se} ${sel === 'e:' + m.id + ':' + e.id ? 'sel' : ''}" data-pino="e:${m.id}:${e.id}" style="left:${e.pino.x}%;top:${e.pino.y}%">
        <div class="bola">${equipIcon(e.tipo)}</div></div>`;
    }
  }
  return `<div class="mapa ${editavel && sel ? 'colocando' : ''}" data-mapa="${editavel ? 'edit' : 'ver'}"><img ${imgAttr} alt="Planta da edificação">${pinos}</div>`;
}

// Arrastar pinos e posicionar o item selecionado com um toque.
export function ativarMapa(raiz, D, { obterSel, aoPosicionar, aoMover }) {
  const mapa = raiz.querySelector('[data-mapa="edit"]');
  if (!mapa) return;
  const pos = (ev) => {
    const r = mapa.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(100, ((ev.clientX - r.left) / r.width) * 100)),
      y: Math.max(0, Math.min(100, ((ev.clientY - r.top) / r.height) * 100)),
    };
  };
  let arrasto = null;
  mapa.addEventListener('pointerdown', (ev) => {
    const p = ev.target.closest('.pino');
    if (p) {
      ev.preventDefault();
      arrasto = { el: p, chave: p.dataset.pino, moveu: false, id: ev.pointerId };
      p.setPointerCapture(ev.pointerId);
      return;
    }
    const sel = obterSel();
    if (sel) aoPosicionar(sel, pos(ev));
  });
  mapa.addEventListener('pointermove', (ev) => {
    if (!arrasto || ev.pointerId !== arrasto.id) return;
    const q = pos(ev);
    arrasto.moveu = true;
    arrasto.el.style.left = q.x + '%';
    arrasto.el.style.top = q.y + '%';
    arrasto.q = q;
  });
  const fim = (ev) => {
    if (!arrasto || ev.pointerId !== arrasto.id) return;
    const a = arrasto;
    arrasto = null;
    if (a.moveu && a.q) aoMover(a.chave, a.q);
    else aoMover(a.chave, null); // toque sem arrastar: seleciona
  };
  mapa.addEventListener('pointerup', fim);
  mapa.addEventListener('pointercancel', fim);
}

export function localizarPino(D, chave) {
  const [t, cid, eid] = chave.split(':');
  const m = D.comodos.find((x) => x.id === cid);
  if (!m) return null;
  if (t === 'c') return m;
  return (m.equipamentos || []).find((e) => e.id === eid) || null;
}

// Desenha a planta com os pinos em um canvas (para o PDF). Retorna dataURL JPEG.
export function mapaParaImagem(url, D, av) {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      const W = Math.min(1600, img.width);
      const k = W / img.width;
      const c = document.createElement('canvas');
      c.width = W;
      c.height = Math.round(img.height * k);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const R = Math.max(14, Math.round(W / 70));
      const pino = (x, y, cor, rotulo, quadrado) => {
        const px = (x / 100) * c.width, py = (y / 100) * c.height;
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,.35)';
        ctx.shadowBlur = 6;
        ctx.fillStyle = cor;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        if (quadrado) ctx.rect(px - R * 0.7, py - R * 1.4, R * 1.4, R * 1.4);
        else { ctx.arc(px, py - R, R, 0, Math.PI * 2); }
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        if (!quadrado) {
          ctx.fillStyle = cor;
          ctx.beginPath();
          ctx.moveTo(px - R * 0.5, py - R * 0.3);
          ctx.lineTo(px + R * 0.5, py - R * 0.3);
          ctx.lineTo(px, py + 2);
          ctx.fill();
        }
        if (rotulo) {
          ctx.font = `700 ${Math.round(R * 0.85)}px Arial`;
          const w = ctx.measureText(rotulo).width + 10;
          ctx.fillStyle = 'rgba(43,45,49,.9)';
          ctx.fillRect(px - w / 2, py + 4, w, R * 1.2);
          ctx.fillStyle = '#fff';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(rotulo, px, py + 4 + R * 0.6);
        }
      };
      for (const m of D.comodos) {
        for (const e of m.equipamentos || []) if (e.pino) pino(e.pino.x, e.pino.y, STATUS[av.itens[e.id]?.status || 'cinza'].cor, equipInfo(e.tipo).curto, true);
        if (m.pino) pino(m.pino.x, m.pino.y, STATUS[av.porComodo[m.id]?.status || 'cinza'].cor, m.nome || comodoInfo(m.tipo).nome, false);
      }
      res({ dataUrl: c.toDataURL('image/jpeg', 0.85), largura: c.width, altura: c.height });
    };
    img.onerror = () => res(null);
    img.src = url;
  });
}
