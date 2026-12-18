// Desempenho dos atletas: treinos x jogos oficiais (torneios e amistosos). Mesmo arquivo no Biribol, Basquete e Basquete AEM.
// Treinos: jogos do placar à mão do Ao vivo do treino (com os times montados), guardados por aovivo.js em ao_vivo/tj_{app}_{jid}.
// Jogos oficiais: súmulas dos torneios do próprio app (<col>_torneios/{id}/jogos), menos demonstração e simulação.
// O atleta é o mesmo nos dois lados pelo NOME (com os apelidos do elenco: ctx.canon).
import * as C from "./torneio-core.js";
import * as BQ from "./basquete.js";
import { criarPeriodo } from "./periodos.js";

const semAc = t => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "");
const chave = t => semAc(t).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const DIA = 86400000;
const fmt1 = v => v == null || !isFinite(v) ? "–" : (Math.round(v * 10) / 10).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fmtP = v => v == null || !isFinite(v) ? "–" : Math.round(v * 100) + "%";
const fmtD = s => { if (!s) return ""; const [y, m, d] = s.split("-"); return d + "/" + m + "/" + y.slice(2); };
const tsDia = s => { const [y, m, d] = String(s || "").split("-").map(Number); return y ? new Date(y, (m || 1) - 1, d || 1).getTime() : 0; };
const media = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
// cores das duas séries (azul x laranja: distinguíveis também por quem tem daltonismo); o texto usa as cores do app
const COR = { treino: "#2f7fe0", jogo: "#f08c1a" };

function hLocal(tag, props, ...kids) {
  const e = tag === "svg" || props && props.__svg ? document.createElementNS("http://www.w3.org/2000/svg", tag) : document.createElement(tag);
  if (props) for (const [k, v] of Object.entries(props)) {
    if (k === "__svg" || v == null || v === false) continue;
    if (k === "class") e.setAttribute("class", v); else if (k === "text") e.textContent = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (k === "style") e.style.cssText = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  kids.flat(9).forEach(c => { if (c == null || c === false) return; e.append(c.nodeType ? c : document.createTextNode(String(c))); });
  return e;
}
const S = (tag, props, ...kids) => hLocal(tag, { ...(props || {}), __svg: true }, ...kids);

const CSS = `
.dz{display:flex;flex-direction:column;gap:12px}
.dz .t-card{margin:0}
.dz-topo{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}
.dz-chips{display:flex;flex-wrap:wrap;gap:6px}
.dz-chips button{padding:6px 10px;font-size:.85em}
.dz-chips button[aria-pressed=true]{background:var(--accent);color:var(--accent-fg,#fff);border-color:var(--accent)}
.dz-leg{display:flex;gap:14px;flex-wrap:wrap;font-size:.82em;color:var(--muted)}
.dz-leg i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:5px;vertical-align:-2px}
.dz-qs{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}
.dz-q{border:1px solid var(--line);border-radius:12px;padding:9px 11px;background:var(--soft,transparent)}
.dz-q small{display:block;font-size:.72em;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}
.dz-q b{display:block;font-size:1.35em;line-height:1.15;margin-top:2px}
.dz-q span{display:block;font-size:.78em;color:var(--muted)}
.dz-vs{display:grid;grid-template-columns:1fr auto auto auto;gap:4px 10px;align-items:center;font-size:.92em}
.dz-vs .dz-h{font-size:.72em;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}
.dz-vs .dz-n{text-align:right;font-variant-numeric:tabular-nums;font-weight:700}
.dz-d{font-size:.8em;font-weight:800;padding:2px 7px;border-radius:20px;white-space:nowrap;text-align:center}
.dz-d.up{background:color-mix(in srgb,var(--ok,#2a9d55) 18%,transparent);color:var(--ok,#2a9d55)}
.dz-d.dn{background:color-mix(in srgb,var(--danger,#d64545) 18%,transparent);color:var(--danger,#d64545)}
.dz-d.eq{background:color-mix(in srgb,var(--muted) 18%,transparent);color:var(--muted)}
.dz-svg{width:100%;height:auto;display:block;overflow:visible}
.dz-svg text{fill:currentColor;font:12px var(--body,system-ui),system-ui,sans-serif}
.dz-svg .g{stroke:var(--line);stroke-width:1}
.dz-svg .m{fill:var(--muted)}
.dz-ins{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px}
.dz-ib{border:1px solid var(--line);border-left:5px solid var(--c);border-radius:12px;padding:10px 12px}
.dz-ib h4{margin:0 0 6px;font-size:.95em}
.dz-ib ul{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:5px;font-size:.9em}
.dz-tab{overflow-x:auto}
.dz-tab table{width:100%;border-collapse:collapse;font-size:.88em;min-width:520px}
.dz-tab th,.dz-tab td{padding:6px 7px;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap}
.dz-tab th{font-size:.74em;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}
.dz-tab th:first-child,.dz-tab td:first-child{text-align:left}
.dz-tab tr.cl{cursor:pointer}
.dz-tab tr.cl:hover td{background:color-mix(in srgb,var(--accent) 8%,transparent)}
.dz-nome{display:flex;align-items:center;gap:8px;min-width:0}
.dz-nome .el-av{flex:none}
.dz-atl{display:flex;align-items:center;gap:10px}
.dz-atl select{flex:1;min-width:0}
.dz-vazio{padding:18px;text-align:center;color:var(--muted)}
.dz-tr{font-weight:800}
html.tela-pc .dz{display:grid;grid-template-columns:repeat(auto-fill,minmax(520px,1fr));align-items:start}
html.tela-pc .dz>.dz-topo,html.tela-pc .dz>.dz-larga{grid-column:1/-1}
.dz-tr.up{color:var(--ok,#2a9d55)} .dz-tr.dn{color:var(--danger,#d64545)} .dz-tr.eq{color:var(--muted)}
`;

export function montarDesempenho(ctx) {
  const h = ctx.h || hLocal, { db, esporte } = ctx, { collection, onSnapshot, query, where } = ctx.fs;
  const BIR = esporte === "biribol";
  const canon = n => (ctx.canon ? ctx.canon(n) : n) || n;
  const root = h("div", { class: "dz" });
  if (!document.getElementById("dz-css")) document.head.append(h("style", { id: "dz-css", text: CSS }));

  let treinos = [], torneios = {}, jogosT = {}, ligado = false, sujo = true;
  const ouvJogos = {};
  let atlSel = null, verTodos = false, ctxCmp = "tudo";
  const PER = criarPeriodo({ chave: "dz-" + ctx.appTreino, aoMudar: () => desenhar() });

  function ligar() {
    if (ligado) return; ligado = true;
    onSnapshot(query(collection(db, "ao_vivo"), where("tj", "==", ctx.appTreino)), s => { treinos = s.docs.map(d => ({ id: d.id, ...d.data() })); sujo = true; desenhar(); },
      e => { console.error(e); });
    onSnapshot(collection(db, ctx.colTorneios), s => {
      const vistos = new Set();
      s.docs.forEach(d => { const T = { id: d.id, ...d.data() }; if (T.demo || T.simulacao || T.simulacaoDe) return; vistos.add(d.id); torneios[d.id] = T;
        if (!ouvJogos[d.id]) ouvJogos[d.id] = onSnapshot(collection(db, ctx.colTorneios, d.id, "jogos"), sj => { jogosT[d.id] = sj.docs.map(x => ({ id: x.id, ...x.data() })); sujo = true; desenhar(); }, () => {}); });
      Object.keys(torneios).forEach(id => { if (!vistos.has(id)) { delete torneios[id]; delete jogosT[id]; if (ouvJogos[id]) { ouvJogos[id](); delete ouvJogos[id]; } } });
      sujo = true; desenhar();
    }, e => console.error(e));
  }

  /* ---------- registros por atleta: um por jogo ---------- */
  // ctxJ: "treino" | "jogo"; origem: rótulo para mostrar
  let cache = null;
  function registros() {
    if (cache && !sujo) return cache;
    const porK = {}, nomes = {};
    const add = (nome, r) => { const c = canon(nome), k = chave(c); if (!k) return; nomes[k] = nomes[k] || c; (porK[k] = porK[k] || []).push(r); };
    const chavesTreino = new Set();
    // treinos (e amistosos marcados no placar à mão do treino)
    treinos.forEach(t => {
      const amist = /amistoso/i.test(t.rotulo || "");
      ["a", "b"].forEach(l => ((t.jog || {})[l] || []).forEach(p => {
        const st = (t.stats || {})[p.id] || {};
        const r = { ctx: amist ? "jogo" : "treino", origem: t.rotulo || "Rachão", dia: t.dia, ts: t.em || tsDia(t.dia), id: t.id, eq: l === "a" ? t.nomeA : t.nomeB, adv: l === "a" ? t.nomeB : t.nomeA,
          venceu: t.venc ? t.venc === l : null, p: st.p || 0, b: st.b || 0, as: st.as || 0, c1: st.c1 || 0, c2: st.c2 || 0, c3: st.c3 || 0, ro: st.ro || 0, rd: st.rd || 0, rb: st.rb || 0, f: p.f || 0, ptT: (t.pts || {})[l] || 0, ptA: (t.pts || {})[l === "a" ? "b" : "a"] || 0,
          nSets: (t.sets || []).filter(x => x.a || x.b).length || null, fonte: "treino" };
        add(p.nome, r); if (!amist) chavesTreino.add(chave(canon(p.nome)));
      }));
    });
    // torneios: atleta entra no jogo em que tem estatística marcada na súmula
    Object.values(torneios).forEach(T => {
      const eqs = T.equipes || [];
      (jogosT[T.id] || []).forEach(j => {
        if (j.status !== "encerrado" || j.wo || !j.a || !j.b) return;
        const stats = j.stats || {}; if (!Object.keys(stats).length) return;
        const res = C.resultado(esporte, j), resumo = !BIR && j.mesa ? (() => { try { return BQ.resumo(j); } catch (e) { return null; } })() : null;
        const et = (T.etapas || [])[j.etapa] || {}, dia = j.data || et.data || "";
        const pt = { a: res.pa || 0, b: res.pb || 0 };
        ["a", "b"].forEach(l => {
          const E = eqs.find(e => e.id === j[l]); if (!E) return;
          (E.atletas || []).forEach(a => {
            const st = stats[a.id]; if (!st) return;
            // nome do torneio pode ter apelido entre parênteses: tenta o nome inteiro, sem o apelido e o próprio apelido
            const cands = [a.nome, String(a.nome || "").replace(/\s*\(.*?\)\s*/g, " ").trim(), (String(a.nome || "").match(/\((.*?)\)/) || [])[1]].filter(Boolean);
            const nome = cands.find(c => chavesTreino.has(chave(canon(c)))) || cands[1] || cands[0];
            add(nome, { ctx: "jogo", origem: T.nome || "Torneio", dia, ts: tsDia(dia) + (j.hora ? (Number(j.hora.slice(0, 2)) * 60 + Number(j.hora.slice(3, 5))) * 60000 : 0), id: T.id + "/" + j.id,
              eq: E.nome, adv: (eqs.find(e => e.id === j[l === "a" ? "b" : "a"]) || {}).nome || "", venceu: res.venc ? res.venc === j[l] : null,
              p: st.p || 0, b: st.b || 0, as: st.as || 0, c1: st.c1 || 0, c2: st.c2 || 0, c3: st.c3 || 0, ro: st.ro || 0, rd: st.rd || 0, rb: st.rb || 0, f: resumo && resumo.atl[a.id] ? resumo.atl[a.id].f || 0 : 0,
              llc: resumo && resumo.atl[a.id] ? resumo.atl[a.id].llc || 0 : 0, llt: resumo && resumo.atl[a.id] ? resumo.atl[a.id].llt || 0 : 0, temMesa: !!resumo,
              ptT: pt[l], ptA: pt[l === "a" ? "b" : "a"], nSets: BIR ? (j.sets || []).filter(x => x.a || x.b).length : null, fonte: "torneio" });
          });
        });
      });
    });
    Object.values(porK).forEach(rs => rs.sort((x, y) => x.ts - y.ts));
    cache = { porK, nomes, chavesTreino }; sujo = false;
    return cache;
  }
  const noPeriodo = rs => { const f = PER.A(); return rs.filter(r => r.ts >= f.ini && r.ts <= f.fim); };

  /* ---------- métricas ---------- */
  // por jogo: pontos, bloqueios/tocos, assistências; % de vitórias; participação nos pontos do time; basquete: cestas e faltas
  const METR = BIR ? [
    { k: "ppj", rot: "Pontos por jogo", c: "Pts/j", f: fmt1, treinar: "ataque e finalização (cortada e largada) com bloqueio armado" },
    { k: "pps", rot: "Pontos por set", c: "Pts/set", f: fmt1, treinar: "regularidade de ataque ao longo do set" },
    { k: "bpj", rot: "Bloqueios por jogo", c: "Blq/j", f: fmt1, treinar: "bloqueio: tempo de salto, leitura do atacante e posição de rede" },
    { k: "aspj", rot: "Assistências por jogo", c: "Ast/j", f: fmt1, treinar: "levantamento e distribuição (passe para o atacante livre)" },
    { k: "part", rot: "Participação nos pontos do time", c: "Part.", f: fmtP, treinar: "pedir a bola e se oferecer como opção de ataque" },
    { k: "pctV", rot: "Vitórias", c: "Vit.", f: fmtP, treinar: "situações de fim de set (placar apertado)" },
  ] : [
    { k: "ppj", rot: "Pontos por jogo", c: "Pts/j", f: fmt1, treinar: "finalização perto da cesta e arremesso de média distância" },
    { k: "c3pj", rot: "Cestas de 3 por jogo", c: "3P/j", f: fmt1, treinar: "arremesso de 3 (série de arremessos em movimento, saída de bloqueio)" },
    { k: "c2pj", rot: "Cestas de 2 por jogo", c: "2P/j", f: fmt1, treinar: "bandeja, jogo de costas e infiltração" },
    { k: "c1pj", rot: "Lances livres convertidos por jogo", c: "LL/j", f: fmt1, treinar: "lance livre (rotina e repetição sob cansaço)" },
    { k: "aspj", rot: "Assistências por jogo", c: "Ast/j", f: fmt1, treinar: "passe e leitura de jogo (pick and roll, extra pass)" },
    { k: "bpj", rot: "Tocos por jogo", c: "Toco/j", f: fmt1, treinar: "defesa de aro e tempo de salto" },
    { k: "rebpj", rot: "Rebotes por jogo", c: "Reb/j", f: fmt1, treinar: "bloqueio de rebote (box out), leitura da bola e ataque ao rebote ofensivo" },
    { k: "rbpj", rot: "Roubadas de bola por jogo", c: "Rou/j", f: fmt1, treinar: "defesa de linha de passe, mãos ativas e antecipação" },
    { k: "fpj", rot: "Faltas por jogo", c: "Falt/j", f: fmt1, inv: true, treinar: "defesa sem falta: posicionamento, pés e mãos para cima" },
    { k: "part", rot: "Participação nos pontos do time", c: "Part.", f: fmtP, treinar: "agressividade ofensiva (atacar a cesta, pedir a bola)" },
    { k: "pctV", rot: "Vitórias", c: "Vit.", f: fmtP, treinar: "situações de fim de jogo (posses decisivas)" },
  ];
  function agg(rs) {
    const n = rs.length; if (!n) return { n: 0 };
    const s = k => rs.reduce((t, r) => t + (r[k] || 0), 0);
    const dec = rs.filter(r => r.venceu != null), v = dec.filter(r => r.venceu).length;
    const ptT = s("ptT"), sets = rs.reduce((t, r) => t + (r.nSets || 0), 0);
    const comMesa = rs.filter(r => r.fonte === "treino" || r.temMesa);
    return { n, v, d: dec.length - v, pctV: dec.length ? v / dec.length : null, p: s("p"), b: s("b"), as: s("as"), c1: s("c1"), c2: s("c2"), c3: s("c3"), f: s("f"),
      ppj: s("p") / n, bpj: s("b") / n, aspj: s("as") / n, c1pj: s("c1") / n, c2pj: s("c2") / n, c3pj: s("c3") / n, fpj: comMesa.length ? comMesa.reduce((t, r) => t + (r.f || 0), 0) / comMesa.length : null,
      ro: s("ro"), rd: s("rd"), rb: s("rb"), rebpj: s("ro") + s("rd") ? (s("ro") + s("rd")) / n : null, rbpj: s("rb") ? s("rb") / n : null, // só com rebotes/roubadas marcados
      pps: sets ? s("p") / sets : null, part: ptT ? s("p") / ptT : null, maxP: Math.max(...rs.map(r => r.p || 0)), ult: rs[n - 1].dia };
  }
  // tendência: inclinação da reta (mínimos quadrados) dos pontos por jogo, em % da média por jogo; e últimos 5 x anteriores
  function tendencia(rs, k = "p") {
    const ys = rs.map(r => r[k] || 0), n = ys.length; if (n < 4) return null;
    const mx = (n - 1) / 2, my = media(ys); let num = 0, den = 0; ys.forEach((y, i) => { num += (i - mx) * (y - my); den += (i - mx) ** 2; });
    const slope = den ? num / den : 0, rel = my ? slope * (n - 1) / my : 0;
    const ult = ys.slice(-5), ant = ys.slice(0, -5), mU = media(ult), mA = ant.length ? media(ant) : null;
    return { rel, dir: rel > 0.15 ? "up" : rel < -0.15 ? "dn" : "eq", mU, mA, dRec: mA ? (mU - mA) / Math.max(mA, 0.5) : null };
  }
  const delta = (a, b, inv) => { if (a == null || b == null) return null; const d = (b - a) / Math.max(Math.abs(a), 0.25); return { d, cls: Math.abs(d) < 0.1 ? "eq" : (d > 0) !== !!inv ? "up" : "dn" }; };
  const chipD = (dd, txt) => dd ? h("span", { class: "dz-d " + dd.cls, text: (txt != null ? txt : (dd.d > 0 ? "+" : "") + Math.round(dd.d * 100) + "%") }) : h("span", { class: "dz-d eq", text: "–" });
  const seta = dir => dir === "up" ? "▲" : dir === "dn" ? "▼" : "■";

  /* ---------- gráficos (SVG) ---------- */
  // desenhados na largura real do cartão (texto legível no celular); 360 se a aba ainda estiver escondida
  const larg = () => document.documentElement.classList.contains("tela-pc") ? 560 : Math.max(340, Math.min(760, (root.clientWidth || 0) - 30 || 360));
  const svgDe = (W, H, rot) => S("svg", { class: "dz-svg", viewBox: `0 0 ${W} ${H}`, style: "max-width:" + W + "px", role: "img", "aria-label": rot });
  // pontos por jogo ao longo do tempo: treino e jogos oficiais, com média móvel de 3 jogos
  function graficoLinha(rs, k = "p", rot = "Pontos") {
    const W = larg(), H = W < 500 ? 220 : 250, L = 30, R = 10, T = 14, B = 30;
    if (rs.length < 2) return h("p", { class: "dz-vazio", text: "Poucos jogos no período para desenhar a evolução." });
    const t0 = rs[0].ts, t1 = Math.max(rs[rs.length - 1].ts, t0 + DIA), max = Math.max(4, ...rs.map(r => r[k] || 0));
    const yt = Math.ceil(max / 4) * 4, x = ts => L + (ts - t0) / (t1 - t0) * (W - L - R), y = v => T + (1 - v / yt) * (H - T - B);
    const svg = svgDe(W, H, rot + " por jogo ao longo do tempo: treinos e jogos oficiais");
    for (let i = 0; i <= 4; i++) { const v = yt * i / 4; svg.append(S("line", { class: "g", x1: L, x2: W - R, y1: y(v), y2: y(v) }), S("text", { x: L - 6, y: y(v) + 4, "text-anchor": "end", class: "m" }, String(v))); }
    // datas no eixo x (até 5)
    const marcas = [...new Set(rs.map(r => r.dia))]; const passo = Math.max(1, Math.ceil(marcas.length / 5));
    marcas.filter((_, i) => i % passo === 0).forEach(d => svg.append(S("text", { x: x(tsDia(d)), y: H - 12, "text-anchor": "middle", class: "m" }, fmtD(d).slice(0, 5))));
    ["treino", "jogo"].forEach(c => {
      const xs = rs.filter(r => r.ctx === c); if (!xs.length) return;
      const mm = xs.map((r, i) => { const w = xs.slice(Math.max(0, i - 2), i + 1); return [x(r.ts), y(media(w.map(z => z[k] || 0)))]; });
      if (mm.length > 1) svg.append(S("path", { d: mm.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" "), fill: "none", stroke: COR[c], "stroke-width": 2.5, "stroke-linejoin": "round", "stroke-linecap": "round" }));
      xs.forEach(r => { const tt = S("title", null, (c === "treino" ? "Treino" : r.origem) + " · " + fmtD(r.dia) + " · " + (r[k] || 0) + " " + rot.toLowerCase() + (r.adv ? " · x " + r.adv : ""));
        svg.append(S("circle", { cx: x(r.ts), cy: y(r[k] || 0), r: 4.5, fill: COR[c], stroke: "var(--surface,#fff)", "stroke-width": 2 }, tt)); });
    });
    return svg;
  }
  // barras agrupadas: treino x jogos para cada métrica (escala própria por métrica)
  function graficoComparacao(aT, aJ) {
    const ms = METR.filter(m => m.k !== "pctV" && (aT[m.k] != null || aJ[m.k] != null));
    const W = larg(), linha = 46, H = ms.length * linha + 10, L = W < 500 ? 108 : 170, R = 48;
    const svg = svgDe(W, H, "Comparação treino x jogos por métrica");
    ms.forEach((m, i) => {
      const vT = aT[m.k] || 0, vJ = aJ[m.k] || 0, mx = Math.max(vT, vJ, m.k === "part" ? 0.3 : 1), y0 = 6 + i * linha, w = v => (W - L - R) * v / mx;
      svg.append(S("text", { x: 0, y: y0 + 22 }, m.c === "Part." ? "Participação" : m.c === "LL/j" ? "Lances livres" : m.rot.replace(" por jogo", "").replace("Cestas de ", "Cestas de ")));
      [["treino", vT, aT.n], ["jogo", vJ, aJ.n]].forEach(([c, v, n], k) => {
        const yy = y0 + 4 + k * 18; if (!n) { svg.append(S("text", { x: L, y: yy + 12, class: "m" }, "sem jogos")); return; }
        svg.append(S("rect", { x: L, y: yy, width: Math.max(2, w(v)), height: 14, rx: 4, fill: COR[c] }, S("title", null, (c === "treino" ? "Treinos: " : "Jogos: ") + m.f(v))),
          S("text", { x: L + Math.max(2, w(v)) + 6, y: yy + 12 }, m.f(v)));
      });
    });
    return svg;
  }
  // barras horizontais por atleta (time): pontos por jogo no treino e nos jogos
  function graficoTime(lin) {
    const W = larg(), linha = 40, H = lin.length * linha + 8, L = W < 500 ? 104 : 150, R = 40, mx = Math.max(1, ...lin.map(l => Math.max(l.aT.ppj || 0, l.aJ.ppj || 0)));
    const svg = svgDe(W, H, "Pontos por jogo de cada atleta: treinos x jogos");
    lin.forEach((l, i) => {
      const y0 = 4 + i * linha; const mx2 = W < 500 ? 14 : 20; svg.append(S("text", { x: 0, y: y0 + 21 }, l.nome.length > mx2 ? l.nome.slice(0, mx2 - 1) + "…" : l.nome));
      [["treino", l.aT], ["jogo", l.aJ]].forEach(([c, a], k) => { const yy = y0 + 3 + k * 16; if (!a.n) return; const w = (W - L - R) * a.ppj / mx;
        svg.append(S("rect", { x: L, y: yy, width: Math.max(2, w), height: 12, rx: 3, fill: COR[c] }, S("title", null, l.nome + " · " + (c === "treino" ? "treinos" : "jogos") + ": " + fmt1(a.ppj) + " pts/jogo em " + a.n + " jogo(s)")),
          S("text", { x: L + Math.max(2, w) + 5, y: yy + 10, class: "m", style: "font-size:11px" }, fmt1(a.ppj))); });
    });
    return svg;
  }
  const legenda = () => h("div", { class: "dz-leg" }, h("span", null, h("i", { style: "background:" + COR.treino }), "Treinos (rachão / treino)"), h("span", null, h("i", { style: "background:" + COR.jogo }), "Jogos oficiais (torneios e amistosos)"));

  /* ---------- análise: pontos fortes, de atenção, onde treinar, evolução ---------- */
  function analise(k, rsT, rsJ, aT, aJ, timeT, timeJ) {
    const fortes = [], atencao = [], treinar = [], evol = [];
    const nomeM = m => m.rot.toLowerCase();
    METR.forEach(m => {
      if (m.k === "pctV") return;
      const ref = aT.n >= 3 ? [aT, timeT, "nos treinos"] : aJ.n >= 2 ? [aJ, timeJ, "nos jogos"] : null; if (!ref) return;
      const [a, t, onde] = ref, v = a[m.k], mt = t[m.k]; if (v == null || mt == null || !mt) return;
      if (!m.inv && v >= mt * 1.3 && v > 0) fortes.push(m.rot + ": " + m.f(v) + " " + onde + " (média do grupo " + m.f(mt) + ").");
      if (m.inv && v <= mt * 0.7) fortes.push("Poucas faltas: " + m.f(v) + " por jogo " + onde + " (grupo " + m.f(mt) + ").");
      if (!m.inv && v < mt * 0.6) { atencao.push(m.rot + " abaixo do grupo " + onde + ": " + m.f(v) + " (grupo " + m.f(mt) + ")."); treinar.push(m.treinar); }
      if (m.inv && v > mt * 1.4 && v >= 2) { atencao.push("Faltas acima do grupo " + onde + ": " + m.f(v) + " por jogo (grupo " + m.f(mt) + ")."); treinar.push(m.treinar); }
    });
    // treino x jogo
    if (aT.n >= 3 && aJ.n >= 2) METR.forEach(m => {
      const vT = aT[m.k], vJ = aJ[m.k]; if (vT == null || vJ == null) return; const dd = delta(vT, vJ, m.inv); if (!dd) return;
      if (m.k === "ppj" && dd.d <= -0.2) { atencao.push("Rende menos em jogo oficial: " + fmt1(vJ) + " pontos por jogo nos jogos contra " + fmt1(vT) + " nos treinos (" + Math.round(dd.d * 100) + "%)."); treinar.push("simulados com placar, juiz e pressão de jogo (treino que vale ponto), para levar o rendimento do treino para o jogo"); }
      else if (m.k === "ppj" && dd.d >= 0.2) fortes.push("Cresce em jogo oficial: " + fmt1(vJ) + " pontos por jogo nos jogos contra " + fmt1(vT) + " nos treinos (+" + Math.round(dd.d * 100) + "%).");
      else if (m.k !== "ppj" && m.k !== "pctV" && dd.cls === "dn" && Math.abs(dd.d) >= 0.35 && Math.max(vT, vJ) >= (m.k === "part" ? 0.08 : 0.8)) { atencao.push(m.rot + ": cai do treino para o jogo (" + m.f(vT) + " → " + m.f(vJ) + ")."); treinar.push(m.treinar + ", em ritmo e pressão de jogo"); }
    });
    // evolução (tendência) em cada contexto
    [["treinos", rsT], ["jogos", rsJ]].forEach(([onde, rs]) => {
      const tr = tendencia(rs); if (!tr) return;
      if (tr.dir === "up") evol.push({ up: true, t: "Pontos em alta nos " + onde + ": " + (tr.mA != null ? fmt1(tr.mA) + " → " + fmt1(tr.mU) + " por jogo (últimos 5 x anteriores)." : "tendência de subida.") });
      if (tr.dir === "dn") { evol.push({ up: false, t: "Pontos em queda nos " + onde + ": " + (tr.mA != null ? fmt1(tr.mA) + " → " + fmt1(tr.mU) + " por jogo (últimos 5 x anteriores)." : "tendência de queda.") });
        atencao.push("Queda recente de pontos nos " + onde + "."); treinar.push(METR[0].treinar + " (retomar o ritmo: a média caiu nos últimos jogos)"); }
      ["b", "as"].forEach(kk => { const t2 = tendencia(rs, kk); if (t2 && t2.dir !== "eq" && t2.mA != null && Math.max(t2.mA, t2.mU) >= 0.6)
        evol.push({ up: t2.dir === "up", t: (kk === "b" ? (BIR ? "Bloqueios" : "Tocos") : "Assistências") + " " + (t2.dir === "up" ? "subindo" : "caindo") + " nos " + onde + ": " + fmt1(t2.mA) + " → " + fmt1(t2.mU) + " por jogo." }); });
    });
    if (aT.n >= 4 && aT.pctV != null && aT.pctV < 0.35) atencao.push("Time dele vence pouco nos treinos (" + fmtP(aT.pctV) + ").");
    if (aJ.n >= 3 && aJ.pctV != null && aJ.pctV < 0.35) atencao.push("Poucas vitórias nos jogos oficiais (" + fmtP(aJ.pctV) + ").");
    if (aT.n < 3) atencao.push("Poucos treinos com estatística (" + aT.n + "): monte os times no Ao vivo do treino e marque os pontos por atleta.");
    if (!aJ.n) atencao.push("Ainda sem jogos oficiais com estatística (súmula com pontos por atleta).");
    return { fortes, atencao, treinar: [...new Set(treinar)], evol };
  }

  /* ---------- telas ---------- */
  const card = (...k) => h("div", { class: "t-card" }, ...k), cardL = (...k) => h("div", { class: "t-card dz-larga" }, ...k);
  const quadro = (rot, v, sub) => h("div", { class: "dz-q" }, h("small", { text: rot }), h("b", { text: v }), sub ? h("span", { text: sub }) : null);
  const av = n => ctx.avatar ? ctx.avatar(n) : null;

  function dadosTime() {
    const { porK, nomes, chavesTreino } = registros();
    const lin = Object.keys(porK).map(k => {
      const rs = noPeriodo(porK[k]), rsT = rs.filter(r => r.ctx === "treino"), rsJ = rs.filter(r => r.ctx === "jogo");
      return { k, nome: nomes[k], rs, rsT, rsJ, aT: agg(rsT), aJ: agg(rsJ), trT: tendencia(rsT), trJ: tendencia(rsJ), doTreino: chavesTreino.has(k) };
    }).filter(l => l.rs.length && (verTodos || l.doTreino)).sort((x, y) => (y.aT.n ? y.aT.ppj : -1) - (x.aT.n ? x.aT.ppj : -1) || (y.aJ.ppj || 0) - (x.aJ.ppj || 0));
    // médias do grupo (por jogo de cada atleta, ponderadas pelos jogos)
    const tudo = c => agg(lin.flatMap(l => c === "treino" ? l.rsT : l.rsJ));
    return { lin, timeT: tudo("treino"), timeJ: tudo("jogo") };
  }

  function desenhar() {
    if (!root.isConnected && !ctx.sempre) { /* desenha quando a aba abrir */ }
    sujo = sujo || false;
    const { lin, timeT, timeJ } = dadosTime();
    root.textContent = "";
    root.append(h("div", { class: "dz-topo" },
      PER.el(),
      h("div", { class: "dz-chips" },
        h("button", { type: "button", class: "ghost", onclick: () => relatorio("pdf") }, "📄 PDF"),
        h("button", { type: "button", class: "ghost", onclick: () => relatorio("xlsx") }, "📊 Excel"))));
    const nT = new Set(lin.flatMap(l => l.rsT.map(r => r.id))).size, nJ = new Set(lin.flatMap(l => l.rsJ.map(r => r.id))).size;
    if (!lin.length) {
      root.append(cardL(h("h3", { text: "Desempenho dos atletas" }),
        h("p", { class: "dz-vazio", text: "Ainda não há jogos com estatística por atleta. No Ao vivo do treino, monte os times (👥 Montar os times) e marque os pontos de cada atleta: cada jogo fica guardado aqui. Os jogos dos torneios entram sozinhos pela súmula." })));
      return;
    }
    const sel = lin.find(l => l.k === atlSel) || null;
    // seletor de atleta
    root.append(cardL(h("div", { class: "dz-atl" }, sel ? av(sel.nome) : null,
      h("select", { "aria-label": "Atleta", onchange: e => { atlSel = e.target.value || null; desenhar(); window.scrollTo({ top: root.getBoundingClientRect().top + scrollY - 70, behavior: "smooth" }); } },
        h("option", { value: "" }, "👥 Visão do grupo (todos os atletas)"),
        [...lin].sort((a, b) => a.nome.localeCompare(b.nome, "pt")).map(l => h("option", { value: l.k, selected: l.k === atlSel }, l.nome + " · " + l.aT.n + " treino(s) · " + l.aJ.n + " jogo(s)")))),
      h("div", { class: "dz-chips", style: "margin-top:8px" }, h("button", { type: "button", class: "ghost", "aria-pressed": String(verTodos), onclick: () => { verTodos = !verTodos; desenhar(); } },
        (verTodos ? "✓ " : "") + "Incluir quem só jogou torneio (sem treino registrado)"))));
    if (sel) return telaAtleta(sel, timeT, timeJ);

    // ---------- visão do grupo ----------
    root.append(cardL(h("h3", { text: "Resumo do grupo" }), legenda(),
      h("div", { class: "dz-qs", style: "margin-top:8px" },
        quadro("Atletas", String(lin.length)), quadro("Jogos de treino", String(nT), "com estatística por atleta"), quadro("Jogos oficiais", String(nJ), "torneios e amistosos"),
        quadro("Pts/jogo · treino", fmt1(timeT.ppj), "média por atleta"), quadro("Pts/jogo · jogos", fmt1(timeJ.ppj), "média por atleta"),
        quadro(BIR ? "Bloqueios/jogo" : "Tocos/jogo", fmt1(timeT.bpj) + " · " + fmt1(timeJ.bpj), "treino · jogos"), quadro("Assist./jogo", fmt1(timeT.aspj) + " · " + fmt1(timeJ.aspj), "treino · jogos"))));
    const cmpG = cardComparacao(null); if (cmpG) root.append(cmpG);
    const top = lin.filter(l => l.aT.n || l.aJ.n).slice(0, 16);
    root.append(card(h("h3", { text: "Pontos por jogo de cada atleta" }), h("p", { class: "cap", text: "Azul = treinos, laranja = jogos oficiais. Toque no nome na tabela abaixo para ver o detalhe do atleta." }), graficoTime(top)));
    // quem evoluiu / caiu
    const comTr = lin.filter(l => l.trT && l.trT.mA != null).map(l => ({ l, d: l.trT.dRec })).sort((a, b) => b.d - a.d);
    const transf = lin.filter(l => l.aT.n >= 3 && l.aJ.n >= 2).map(l => ({ l, d: delta(l.aT.ppj, l.aJ.ppj) })).filter(x => x.d).sort((a, b) => b.d.d - a.d.d);
    const ib = (tit, cor, itens, vazio) => h("div", { class: "dz-ib", style: "--c:" + cor }, h("h4", { text: tit }), itens.length ? h("ul", null, itens.map(t => h("li", null, t))) : h("p", { class: "cap", text: vazio }));
    root.append(cardL(h("h3", { text: "Tendências e pontos de atenção" }), h("div", { class: "dz-ins" },
      ib("▲ Mais evoluíram nos treinos", "var(--ok,#2a9d55)", comTr.filter(x => x.d > 0.1).slice(0, 5).map(x => x.l.nome + ": " + fmt1(x.l.trT.mA) + " → " + fmt1(x.l.trT.mU) + " pts/jogo"), "Precisa de 6+ treinos por atleta para comparar."),
      ib("▼ Em queda nos treinos", "var(--danger,#d64545)", comTr.filter(x => x.d < -0.1).reverse().slice(0, 5).map(x => x.l.nome + ": " + fmt1(x.l.trT.mA) + " → " + fmt1(x.l.trT.mU) + " pts/jogo"), "Ninguém em queda no período."),
      ib("🏆 Levam o treino para o jogo", COR.jogo, transf.filter(x => x.d.d >= -0.1).slice(0, 5).map(x => x.l.nome + ": " + fmt1(x.l.aT.ppj) + " no treino → " + fmt1(x.l.aJ.ppj) + " no jogo"), "Precisa de 3+ treinos e 2+ jogos por atleta."),
      ib("⚠️ Rendem menos em jogo", "var(--danger,#d64545)", transf.filter(x => x.d.d <= -0.2).reverse().slice(0, 5).map(x => x.l.nome + ": " + fmt1(x.l.aT.ppj) + " no treino → " + fmt1(x.l.aJ.ppj) + " no jogo (" + Math.round(x.d.d * 100) + "%)"), "Ninguém caindo mais de 20% do treino para o jogo."))));
    // tabela
    const cols = [["Atleta"], ["Tr."], ["Pts/j"], [BIR ? "Blq/j" : "Toco/j"], ["Ast/j"], ["Vit."], ["Jogos"], ["Pts/j"], [BIR ? "Blq/j" : "Toco/j"], ["Ast/j"], ["Vit."], ["Treino→jogo"], ["Tendência"]];
    const tb = h("table", null, h("thead", null,
      h("tr", null, h("th"), h("th", { colspan: 5, style: "text-align:center;color:" + COR.treino }, "Treinos"), h("th", { colspan: 5, style: "text-align:center;color:" + COR.jogo }, "Jogos oficiais"), h("th", { colspan: 2 })),
      h("tr", null, cols.map(([c]) => h("th", { text: c })))),
      h("tbody", null, lin.map(l => { const dd = delta(l.aT.ppj, l.aJ.ppj), tr = l.trT || l.trJ;
        return h("tr", { class: "cl", tabindex: 0, onclick: () => { atlSel = l.k; desenhar(); }, onkeydown: e => { if (e.key === "Enter") { atlSel = l.k; desenhar(); } } },
          h("td", null, h("span", { class: "dz-nome" }, av(l.nome), l.nome)),
          h("td", { text: l.aT.n || "–" }), h("td", { text: l.aT.n ? fmt1(l.aT.ppj) : "–" }), h("td", { text: l.aT.n ? fmt1(l.aT.bpj) : "–" }), h("td", { text: l.aT.n ? fmt1(l.aT.aspj) : "–" }), h("td", { text: fmtP(l.aT.pctV) }),
          h("td", { text: l.aJ.n || "–" }), h("td", { text: l.aJ.n ? fmt1(l.aJ.ppj) : "–" }), h("td", { text: l.aJ.n ? fmt1(l.aJ.bpj) : "–" }), h("td", { text: l.aJ.n ? fmt1(l.aJ.aspj) : "–" }), h("td", { text: fmtP(l.aJ.pctV) }),
          h("td", null, l.aT.n && l.aJ.n ? chipD(dd) : "–"), h("td", null, tr ? h("span", { class: "dz-tr " + tr.dir, text: seta(tr.dir) }) : "–")); })));
    root.append(cardL(h("h3", { text: "Todos os atletas" }), h("p", { class: "cap", text: "Treino→jogo = quanto os pontos por jogo mudam do treino para o jogo oficial. Tendência = pontos por jogo nos treinos (ou nos jogos, sem treino) ao longo do período." }), h("div", { class: "dz-tab" }, tb)));
  }

  function telaAtleta(l, timeT, timeJ) {
    const { aT, aJ, rsT, rsJ } = l, an = analise(l.k, rsT, rsJ, aT, aJ, timeT, timeJ);
    root.append(cardL(h("h3", { text: l.nome }), legenda(),
      h("div", { class: "dz-qs", style: "margin-top:8px" },
        quadro("Treinos", String(aT.n), aT.n ? aT.v + "V " + aT.d + "D" : "sem registro"), quadro("Jogos oficiais", String(aJ.n), aJ.n ? aJ.v + "V " + aJ.d + "D" : "sem registro"),
        quadro("Pontos · treino", String(aT.p || 0), aT.n ? fmt1(aT.ppj) + " por jogo" : ""), quadro("Pontos · jogos", String(aJ.p || 0), aJ.n ? fmt1(aJ.ppj) + " por jogo" : ""),
        quadro("Recorde num jogo", String(Math.max(aT.maxP || 0, aJ.maxP || 0)), "pontos"),
        quadro("Último registro", fmtD([aT.ult, aJ.ult].filter(Boolean).sort().pop() || ""), ""))));
    // comparação lado a lado
    const vs = h("div", { class: "dz-vs" }, h("span", { class: "dz-h" }, "Métrica"), h("span", { class: "dz-h dz-n", style: "color:" + COR.treino }, "Treino"), h("span", { class: "dz-h dz-n", style: "color:" + COR.jogo }, "Jogo"), h("span", { class: "dz-h" }, "Δ"));
    METR.forEach(m => { const vT = aT.n ? aT[m.k] : null, vJ = aJ.n ? aJ[m.k] : null; if (vT == null && vJ == null) return;
      const dd = delta(vT, vJ, m.inv), pp = m.f === fmtP && vT != null && vJ != null ? Math.round((vJ - vT) * 100) : null;
      vs.append(h("span", { text: m.rot }), h("span", { class: "dz-n", text: m.f(vT) }), h("span", { class: "dz-n", text: m.f(vJ) }), chipD(dd, pp != null ? (pp > 0 ? "+" : "") + pp + " p.p." : null)); });
    root.append(card(h("h3", { text: "Treino x jogo oficial" }), h("p", { class: "cap", text: "Δ = diferença do jogo em relação ao treino (verde = melhor no jogo, vermelho = pior)." }), vs,
      h("div", { style: "margin-top:12px" }, graficoComparacao(aT, aJ))));
    const cmpA = cardComparacao(l.k); if (cmpA) root.append(cmpA);
    root.append(card(h("h3", { text: "Evolução dos pontos" }), h("p", { class: "cap", text: "Cada bolinha é um jogo; a linha é a média dos últimos 3." }), graficoLinha([...rsT, ...rsJ].sort((a, b) => a.ts - b.ts), "p", "Pontos")));
    const extra = BIR ? [["b", "Bloqueios"], ["as", "Assistências"]] : [["c3", "Cestas de 3"], ["as", "Assistências"], ["f", "Faltas"]];
    extra.forEach(([k, rot]) => { const rs = [...rsT, ...rsJ].sort((a, b) => a.ts - b.ts); if (rs.some(r => r[k])) root.append(card(h("h3", { text: "Evolução: " + rot.toLowerCase() }), graficoLinha(rs, k, rot))); });
    const ib = (tit, cor, itens, vazio) => h("div", { class: "dz-ib", style: "--c:" + cor }, h("h4", { text: tit }), itens.length ? h("ul", null, itens.map(t => h("li", null, t))) : h("p", { class: "cap", text: vazio }));
    root.append(cardL(h("h3", { text: "Leitura do desempenho" }), h("div", { class: "dz-ins" },
      ib("✅ Pontos fortes", "var(--ok,#2a9d55)", an.fortes, "Nada acima da média do grupo ainda."),
      ib("⚠️ Pontos de atenção", "var(--danger,#d64545)", an.atencao, "Nenhum ponto de atenção no período."),
      ib("🎯 Onde treinar mais", "var(--accent)", an.treinar.map(t => t[0].toUpperCase() + t.slice(1) + "."), "Manter a rotina atual."),
      ib("📈 Onde melhorou / piorou", COR.jogo, an.evol.map(e => (e.up ? "▲ " : "▼ ") + e.t), "Precisa de 4+ jogos em cada contexto para ver tendência."))));
    // últimos jogos
    const ult = [...rsT, ...rsJ].sort((a, b) => b.ts - a.ts).slice(0, 20);
    root.append(cardL(h("h3", { text: "Últimos jogos" }), h("div", { class: "dz-tab" }, h("table", null,
      h("thead", null, h("tr", null, ["Data", "Tipo", "Time x Adversário", "Res.", "Pts", BIR ? "Blq" : "Toco", "Ast"].concat(BIR ? [] : ["3P", "2P", "LL", "Falt"]).map(c => h("th", { text: c })))),
      h("tbody", null, ult.map(r => h("tr", null, h("td", { text: fmtD(r.dia) }), h("td", null, h("span", { class: "dz-nome" }, h("i", { style: "width:9px;height:9px;border-radius:50%;background:" + COR[r.ctx] + ";display:inline-block" }), r.ctx === "treino" ? r.origem : r.origem)),
        h("td", { text: (r.eq || "") + " x " + (r.adv || "") }), h("td", { text: r.venceu == null ? "–" : r.venceu ? "V" : "D" }), h("td", { text: r.p }), h("td", { text: r.b }), h("td", { text: r.as }),
        ...(BIR ? [] : [h("td", { text: r.c3 }), h("td", { text: r.c2 }), h("td", { text: r.c1 }), h("td", { text: r.fonte === "treino" || r.temMesa ? r.f : "–" })]))))))));
  }

  /* ---------- comparação entre dois períodos ---------- */
  function dadosComparacao(k) {
    const fA = PER.A(), fB = PER.B(); if (!fB) return null;
    const { porK, nomes, chavesTreino } = registros();
    const filt = (rs, f) => rs.filter(r => r.ts >= f.ini && r.ts <= f.fim && (ctxCmp === "tudo" || r.ctx === ctxCmp));
    if (k) return { fA, fB, a: agg(filt(porK[k] || [], fA)), b: agg(filt(porK[k] || [], fB)) };
    const lin = Object.keys(porK).filter(x => verTodos || chavesTreino.has(x)).map(x => ({ k: x, nome: nomes[x], a: agg(filt(porK[x], fA)), b: agg(filt(porK[x], fB)) })).filter(x => x.a.n || x.b.n)
      .sort((x, y) => (y.a.n ? y.a.ppj : -1) - (x.a.n ? x.a.ppj : -1));
    const todos = f => { const rs = Object.keys(porK).filter(x => verTodos || chavesTreino.has(x)).flatMap(x => filt(porK[x], f)), g = agg(rs); g.nJ = new Set(rs.map(r => r.id)).size; return g; };
    return { fA, fB, lin, ga: todos(fA), gb: todos(fB) };
  }
  const ROT_CMP = { tudo: "treinos e jogos", treino: "só treinos", jogo: "só jogos oficiais" };
  function cardComparacao(k) {
    const D = dadosComparacao(k); if (!D) return null;
    const chips = h("div", { class: "dz-chips", style: "margin:6px 0" }, Object.entries({ tudo: "Tudo", treino: "Treinos", jogo: "Jogos oficiais" }).map(([v, t]) =>
      h("button", { type: "button", class: "ghost", "aria-pressed": String(ctxCmp === v), onclick: () => { ctxCmp = v; desenhar(); } }, t)));
    const cab = h("p", { class: "cap", text: "Antes = " + D.fB.rot + " · Agora = " + D.fA.rot + " (" + ROT_CMP[ctxCmp] + "). Verde = melhorou, vermelho = piorou." });
    if (k) {
      const vs = h("div", { class: "dz-vs" }, h("span", { class: "dz-h" }, "Métrica"), h("span", { class: "dz-h dz-n" }, "Antes"), h("span", { class: "dz-h dz-n" }, "Agora"), h("span", { class: "dz-h" }, "Δ"));
      vs.append(h("span", { text: "Jogos" }), h("span", { class: "dz-n", text: String(D.b.n) }), h("span", { class: "dz-n", text: String(D.a.n) }), h("span"));
      METR.forEach(m => { const vb = D.b.n ? D.b[m.k] : null, va = D.a.n ? D.a[m.k] : null; if (vb == null && va == null) return;
        const pp = m.f === fmtP && vb != null && va != null ? Math.round((va - vb) * 100) : null;
        vs.append(h("span", { text: m.rot }), h("span", { class: "dz-n", text: m.f(vb) }), h("span", { class: "dz-n", text: m.f(va) }), chipD(delta(vb, va, m.inv), pp != null ? (pp > 0 ? "+" : "") + pp + " p.p." : null)); });
      return card(h("h3", { text: "⇄ Comparação de períodos" }), chips, cab, vs);
    }
    const BL = BIR ? "Blq/j" : "Toco/j";
    const tb = h("table", null, h("thead", null, h("tr", null, ["Atleta", "Jogos antes", "Jogos agora", "Pts/j antes", "Pts/j agora", "Δ pts", BL + " Δ", "Ast/j Δ", "Vit. antes", "Vit. agora"].map(c => h("th", { text: c })))),
      h("tbody", null, [{ nome: "Grupo (média)", a: D.ga, b: D.gb, g: true }, ...D.lin].map(x => h("tr", { class: x.g ? null : "cl", style: x.g ? "font-weight:700" : null, onclick: x.g ? null : () => { atlSel = x.k; desenhar(); } },
        h("td", null, x.g ? x.nome : h("span", { class: "dz-nome" }, av(x.nome), x.nome)), h("td", { text: (x.g ? x.b.nJ : x.b.n) || "–" }), h("td", { text: (x.g ? x.a.nJ : x.a.n) || "–" }),
        h("td", { text: x.b.n ? fmt1(x.b.ppj) : "–" }), h("td", { text: x.a.n ? fmt1(x.a.ppj) : "–" }),
        h("td", null, x.a.n && x.b.n ? chipD(delta(x.b.ppj, x.a.ppj)) : "–"), h("td", null, x.a.n && x.b.n ? chipD(delta(x.b.bpj, x.a.bpj)) : "–"), h("td", null, x.a.n && x.b.n ? chipD(delta(x.b.aspj, x.a.aspj)) : "–"),
        h("td", { text: fmtP(x.b.pctV) }), h("td", { text: fmtP(x.a.pctV) })))));
    const ev = D.lin.filter(x => x.a.n >= 2 && x.b.n >= 2).map(x => ({ x, d: delta(x.b.ppj, x.a.ppj) })).filter(y => y.d).sort((p, q) => q.d.d - p.d.d);
    const ib = (tit, cor, itens, vazio) => h("div", { class: "dz-ib", style: "--c:" + cor }, h("h4", { text: tit }), itens.length ? h("ul", null, itens.map(t => h("li", null, t))) : h("p", { class: "cap", text: vazio }));
    return cardL(h("h3", { text: "⇄ Comparação de períodos" }), chips, cab,
      h("div", { class: "dz-ins" }, ib("▲ Mais evoluíram", "var(--ok,#2a9d55)", ev.filter(y => y.d.d > 0.05).slice(0, 5).map(y => y.x.nome + ": " + fmt1(y.x.b.ppj) + " → " + fmt1(y.x.a.ppj) + " pts/jogo"), "Precisa de 2+ jogos em cada período."),
        ib("▼ Caíram", "var(--danger,#d64545)", ev.filter(y => y.d.d < -0.05).reverse().slice(0, 5).map(y => y.x.nome + ": " + fmt1(y.x.b.ppj) + " → " + fmt1(y.x.a.ppj) + " pts/jogo"), "Ninguém caiu entre os períodos.")),
      h("div", { class: "dz-tab" }, tb));
  }
  function blocoComparacao(k) {
    const D = dadosComparacao(k); if (!D) return [];
    const tit = "Comparação de períodos (" + ROT_CMP[ctxCmp] + "): antes = " + D.fB.rot + " · agora = " + D.fA.rot;
    const pc = (b, a, inv) => { const d = delta(b, a, inv); return d ? (d.d > 0 ? "+" : "") + Math.round(d.d * 100) + "%" : "–"; };
    if (k) return [{ t: "tabela", titulo: tit, cab: ["Métrica", "Antes", "Agora", "Variação"], esq: [0], linhas: [["Jogos", D.b.n, D.a.n, ""], ...METR.filter(m => D.a[m.k] != null || D.b[m.k] != null).map(m => [m.rot, D.b.n ? m.f(D.b[m.k]) : "–", D.a.n ? m.f(D.a[m.k]) : "–", D.a.n && D.b.n ? pc(D.b[m.k], D.a[m.k], m.inv) : "–"])] }];
    return [{ t: "tabela", titulo: tit, cab: ["Atleta", "Jogos antes", "Jogos agora", "Pts/j antes", "Pts/j agora", "Variação"], esq: [0],
      linhas: [{ nome: "Grupo (média)", a: D.ga, b: D.gb, g: 1 }, ...D.lin].map(x => [x.nome, x.g ? x.b.nJ : x.b.n, x.g ? x.a.nJ : x.a.n, x.b.n ? fmt1(x.b.ppj) : "–", x.a.n ? fmt1(x.a.ppj) : "–", x.a.n && x.b.n ? pc(x.b.ppj, x.a.ppj) : "–"]) }];
  }

  /* ---------- relatórios (PDF / Excel) ---------- */
  async function relatorio(tipo) {
    try {
      const X = ctx.exportar ? await ctx.exportar() : await import("./exportar.js");
      const { lin, timeT, timeJ } = dadosTime(), sel = lin.find(l => l.k === atlSel);
      const per = PER.A().rot;
      let spec;
      if (sel) {
        const { aT, aJ, rsT, rsJ } = sel, an = analise(sel.k, rsT, rsJ, aT, aJ, timeT, timeJ), rs = [...rsT, ...rsJ].sort((a, b) => a.ts - b.ts);
        spec = { titulo: "Desempenho – " + sel.nome, sub: "Treinos x jogos oficiais · " + per, blocos: [
          { t: "quadros", titulo: "Resumo", itens: [["Treinos", aT.n, aT.n ? aT.v + "V " + aT.d + "D" : ""], ["Jogos oficiais", aJ.n, aJ.n ? aJ.v + "V " + aJ.d + "D" : ""],
            ["Pts/jogo no treino", fmt1(aT.ppj), aT.p + " pontos"], ["Pts/jogo no jogo", fmt1(aJ.ppj), aJ.p + " pontos"]] },
          { t: "linhas", titulo: "Evolução dos pontos por jogo", cap: "Azul = treinos · laranja = jogos oficiais", series: [
            { nome: "Treinos", cor: COR.treino, pts: rsT.map(r => ({ x: r.ts, y: r.p, rot: fmtD(r.dia) })) }, { nome: "Jogos", cor: COR.jogo, pts: rsJ.map(r => ({ x: r.ts, y: r.p, rot: fmtD(r.dia) })) }] },
          { t: "tabela", titulo: "Treino x jogo oficial", cab: ["Métrica", "Treino", "Jogo", "Diferença"], esq: [0],
            linhas: METR.filter(m => aT[m.k] != null || aJ[m.k] != null).map(m => { const dd = delta(aT.n ? aT[m.k] : null, aJ.n ? aJ[m.k] : null, m.inv); return [m.rot, aT.n ? m.f(aT[m.k]) : "–", aJ.n ? m.f(aJ[m.k]) : "–", dd ? (dd.d > 0 ? "+" : "") + Math.round(dd.d * 100) + "%" : "–"]; }) },
          { t: "lista", titulo: "Pontos fortes", itens: an.fortes },
          { t: "lista", titulo: "Pontos de atenção", itens: an.atencao },
          { t: "lista", titulo: "Onde treinar mais", itens: an.treinar.map(t => t[0].toUpperCase() + t.slice(1) + ".") },
          { t: "lista", titulo: "Onde melhorou / piorou", itens: an.evol.map(e => (e.up ? "Melhorou: " : "Piorou: ") + e.t) },
          { t: "tabela", titulo: "Jogos", cab: ["Data", "Tipo", "Time", "Adversário", "Res.", "Pts", BIR ? "Blq" : "Toco", "Ast"].concat(BIR ? [] : ["3P", "2P", "LL", "Faltas"]), esq: [1, 2, 3],
            linhas: rs.map(r => [fmtD(r.dia), r.ctx === "treino" ? "Treino · " + r.origem : r.origem, r.eq || "", r.adv || "", r.venceu == null ? "–" : r.venceu ? "V" : "D", r.p, r.b, r.as].concat(BIR ? [] : [r.c3, r.c2, r.c1, r.fonte === "treino" || r.temMesa ? r.f : "–"])) },
        ] };
      } else {
        spec = { titulo: "Desempenho do grupo – treinos x jogos", sub: per, blocos: [
          { t: "quadros", titulo: "Resumo", itens: [["Atletas", lin.length, ""], ["Pts/jogo no treino", fmt1(timeT.ppj), "média por atleta"], ["Pts/jogo nos jogos", fmt1(timeJ.ppj), "média por atleta"],
            [BIR ? "Bloqueios/jogo" : "Tocos/jogo", fmt1(timeT.bpj) + " · " + fmt1(timeJ.bpj), "treino · jogos"], ["Assist./jogo", fmt1(timeT.aspj) + " · " + fmt1(timeJ.aspj), "treino · jogos"]] },
          { t: "barras", titulo: "Pontos por jogo nos treinos", itens: lin.filter(l => l.aT.n).sort((a, b) => b.aT.ppj - a.aT.ppj).map(l => ({ nome: l.nome, v: l.aT.ppj, txt: fmt1(l.aT.ppj), extra: l.aT.n + " treinos" })), limitePDF: 25 },
          { t: "barras", titulo: "Pontos por jogo nos jogos oficiais", itens: lin.filter(l => l.aJ.n).sort((a, b) => b.aJ.ppj - a.aJ.ppj).map(l => ({ nome: l.nome, v: l.aJ.ppj, txt: fmt1(l.aJ.ppj), extra: l.aJ.n + " jogos" })), limitePDF: 25 },
          { t: "barras", titulo: "Treino → jogo (variação dos pontos por jogo)", saldo: true, itens: lin.filter(l => l.aT.n >= 2 && l.aJ.n >= 1).map(l => ({ nome: l.nome, v: Math.round(delta(l.aT.ppj, l.aJ.ppj).d * 100) })).sort((a, b) => b.v - a.v).map(i => ({ ...i, txt: (i.v > 0 ? "+" : "") + i.v + "%" })) },
          { t: "tabela", titulo: "Atletas", cab: ["Atleta", "Treinos", "Pts/j T", (BIR ? "Blq" : "Toco") + "/j T", "Ast/j T", "Vit. T", "Jogos", "Pts/j J", (BIR ? "Blq" : "Toco") + "/j J", "Ast/j J", "Vit. J", "Treino→jogo", "Tendência"], esq: [0],
            linhas: lin.map(l => { const dd = delta(l.aT.ppj, l.aJ.ppj), tr = l.trT || l.trJ; return [l.nome, l.aT.n, l.aT.n ? fmt1(l.aT.ppj) : "–", l.aT.n ? fmt1(l.aT.bpj) : "–", l.aT.n ? fmt1(l.aT.aspj) : "–", fmtP(l.aT.pctV),
              l.aJ.n, l.aJ.n ? fmt1(l.aJ.ppj) : "–", l.aJ.n ? fmt1(l.aJ.bpj) : "–", l.aJ.n ? fmt1(l.aJ.aspj) : "–", fmtP(l.aJ.pctV), l.aT.n && l.aJ.n && dd ? (dd.d > 0 ? "+" : "") + Math.round(dd.d * 100) + "%" : "–", tr ? (tr.dir === "up" ? "subindo" : tr.dir === "dn" ? "caindo" : "estável") : "–"]; }) },
          ...lin.filter(l => l.aT.n + l.aJ.n >= 3).map(l => { const an = analise(l.k, l.rsT, l.rsJ, l.aT, l.aJ, timeT, timeJ);
            return { t: "tabela", titulo: l.nome, cab: ["Leitura", "Detalhe"], esq: [0, 1], linhas: [
              ...an.fortes.map(t => ["Ponto forte", t]), ...an.atencao.map(t => ["Atenção", t]), ...an.treinar.map(t => ["Treinar mais", t]), ...an.evol.map(e => [e.up ? "Melhorou" : "Piorou", e.t])] }; }),
        ] };
      }
      spec.blocos.splice(1, 0, ...blocoComparacao(sel ? sel.k : null));
      if (tipo === "pdf") await X.estatPDF(spec, ctx.marca); else await X.estatXLSX(spec, ctx.marca);
    } catch (e) { console.error(e); ctx.toast && ctx.toast("Não deu para gerar o relatório."); }
  }

  return { tela: () => { ligar(); desenhar(); return root; }, atualizar: () => { if (ligado) desenhar(); } };
}
