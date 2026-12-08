// Elenco do treino: lista de atletas pré-cadastrados com foto, para montar a lista do dia tocando nos nomes.
// Mesmo arquivo nos apps com modo Treino (Biribol, Basquete, Basquete AEM).
// Firestore (só o organizador grava; as regras do doc de config já permitem):
//   <config>/elenco = { atletas: { <chave>: { nome, apelidos:["Dida"], mini:"data:image/webp…" (96 px), oculto } } }
//   foto grande do atleta (para os cards da live) = ao_vivo/foto_n-<chave> (a mesma dos cards do rachão).
// Quem põe o nome na lista e não está no elenco entra sozinho (o aparelho do organizador grava ao abrir o app).
// Apelidos: "Dida" vira "Leandro" em todo lugar (lista, ranking, histórico), e a confirmação já sai com o nome certo.
import * as K from "./cards.js";

const chave = n => String(n || "").trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "x";
const iniciais = n => String(n || "?").trim().split(/\s+/).slice(0, 2).map(p => p[0] || "").join("").toUpperCase() || "?";
const corDe = n => { let h = 0; for (const c of String(n)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return "hsl(" + (h % 360) + " 45% 42%)"; };

function el(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else if (k === "style") e.style.cssText = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (k in e && typeof v !== "string") e[k] = v; else e.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}

// miniatura quadrada (rosto) a partir da foto já reduzida
async function miniDe(url, lado = 96) {
  const img = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = url; });
  const c = document.createElement("canvas"); c.width = c.height = lado;
  const g = c.getContext("2d"), s = Math.min(img.width, img.height), sx = (img.width - s) / 2, sy = Math.max(0, (img.height - s) * 0.15);
  g.drawImage(img, sx, sy, s, s, 0, 0, lado, lado);
  let u = c.toDataURL("image/webp", 0.8); if (!u.startsWith("data:image/webp")) u = c.toDataURL("image/jpeg", 0.8);
  return u;
}

export function criarElenco(o) {
  const { db, toast } = o, { doc, onSnapshot, setDoc } = o.fs, ref = doc(db, ...o.caminho);
  const abertos = {};
  let atl = {}, carregou = false, idx = {}, gravando = false, aberto = false, busca = "", editando = null;
  const pode = () => !!(o.podeEditar && o.podeEditar());

  function indexar() {
    idx = {};
    for (const [k, a] of Object.entries(atl)) {
      if (!a || !a.nome) continue;
      idx[k] = a.nome; idx[chave(a.nome)] = a.nome;
    }
    for (const a of Object.values(atl)) if (a && a.nome) (a.apelidos || []).forEach(ap => { const k = chave(ap); if (k && !idx[k]) idx[k] = a.nome; });
  }
  onSnapshot(ref, s => { atl = (s.exists() && s.data().atletas) || {}; carregou = true; indexar(); if (o.aoMudar) o.aoMudar(); }, e => { console.error(e); carregou = true; });

  // nome oficial (apelido → nome do elenco)
  const canon = n => idx[chave(n)] || n;
  const dadosDe = n => { const k = chave(canon(n)); return atl[k] || Object.values(atl).find(a => a && chave(a.nome) === k) || null; };
  const miniDeNome = n => { const a = dadosDe(n); return a && a.mini || null; };

  function avatar(n, cls) {
    const m = miniDeNome(n);
    return m ? el("img", { class: "el-av" + (cls ? " " + cls : ""), src: m, alt: "", loading: "lazy" })
      : el("span", { class: "el-av el-ini" + (cls ? " " + cls : ""), style: "background:" + corDe(canon(n)), "aria-hidden": "true", text: iniciais(canon(n)) });
  }

  // elenco visível = cadastrados (sem os tirados) + quem já pôs o nome em alguma lista e ainda não foi gravado
  function lista() {
    const m = {};
    for (const [k, a] of Object.entries(atl)) if (a && a.nome && !a.oculto) m[chave(a.nome)] = { k, nome: a.nome, cad: true };
    for (const n of (o.nomesDasListas ? o.nomesDasListas() : [])) { const c = canon(n), kk = chave(c); const a = dadosDe(c); if (!m[kk] && !(a && a.oculto)) m[kk] = { k: kk, nome: c, cad: false }; }
    const freq = o.frequencia ? o.frequencia() : {};
    return Object.values(m).sort((a, b) => (freq[chave(b.nome)] || 0) - (freq[chave(a.nome)] || 0) || a.nome.localeCompare(b.nome, "pt-BR"));
  }

  // cadastro automático: o aparelho do organizador grava quem apareceu nas listas e ainda não está no elenco
  async function autoCadastrar() {
    if (!carregou || !pode() || gravando) return;
    const novos = {};
    for (const x of lista()) if (!x.cad && !dadosDe(x.nome)) novos[x.k] = { nome: x.nome, criado: Date.now() };
    if (!Object.keys(novos).length) return;
    gravando = true;
    try { await setDoc(ref, { atletas: novos }, { merge: true }); } catch (e) { console.error(e); } finally { gravando = false; }
  }
  async function salvar(k, campos, msg) {
    try { await setDoc(ref, { atletas: { [k]: campos } }, { merge: true }); if (msg) toast(msg); return true; }
    catch (e) { console.error(e); toast("Não deu para salvar o elenco. Só o organizador pode mudar."); return false; }
  }
  async function enviarFoto(x, file) {
    if (!file) return;
    toast("Preparando a foto…");
    try {
      const url = await K.reduzirFoto(file), mini = await miniDe(url);
      await salvar(x.k, { nome: x.nome, mini });
      // foto grande para os cards da live (placar à mão / rachão usam o nome do atleta)
      try { await setDoc(doc(db, "ao_vivo", K.fotoDoc(K.pidNome(x.nome))), { foto: url, nome: x.nome, em: Date.now() }, { merge: true }); } catch (e) { console.warn("foto dos cards", e); }
      toast("Foto de " + x.nome + " salva.");
    } catch (e) { console.error(e); toast("Não deu para usar essa imagem."); }
  }

  // botões com foto para escolher atletas (organizador monta a lista; atleta toca no próprio nome)
  function seletor({ titulo, dica, excluir, aoEscolher, aberto: abre }) {
    const fora = new Set([...(excluir || [])].map(n => chave(canon(n))));
    const xs = lista().filter(x => !fora.has(chave(x.nome))).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }));
    if (!xs.length) return null;
    const grade = el("div", { class: "el-grade" });
    const pintar = q => {
      grade.textContent = "";
      const qq = chave(q || "");
      xs.filter(x => !qq || qq === "x" || chave(x.nome).includes(qq) || ((dadosDe(x.nome) || {}).apelidos || []).some(a => chave(a).includes(qq)))
        .forEach(x => grade.append(el("button", { type: "button", class: "el-chip", onclick: ev => { ev.currentTarget.disabled = true; aoEscolher(x.nome); } }, avatar(x.nome), el("span", { text: x.nome }))));
    };
    pintar("");
    return el("details", { class: "el-sel", open: abre != null ? !!abre : !!abertos[titulo], ontoggle: e => { abertos[titulo] = e.target.open; } },
      el("summary", null, titulo + " (" + xs.length + ")"),
      dica && el("p", { class: "sub", text: dica }),
      xs.length > 8 && el("input", { class: "el-busca", type: "search", placeholder: "Procurar nome", "aria-label": "Procurar nome no elenco", oninput: e => pintar(e.target.value) }),
      grade);
  }

  // cartão do organizador: nomes, fotos, apelidos
  function gerenciar() {
    if (!pode()) return null;
    const xs = lista(), escondidos = Object.entries(atl).filter(([, a]) => a && a.oculto);
    const det = el("details", { class: "el-ger", open: aberto, ontoggle: e => { aberto = e.target.open; } },
      el("summary", null, "👥 Elenco do treino: nomes e fotos (" + xs.length + ")"),
      el("p", { class: "sub", text: "Atletas pré-cadastrados aparecem com foto para montar a lista do dia com um toque. Quem põe o nome na lista e não está aqui entra sozinho. \"Outros nomes\" junta apelidos (ex.: Dida = Leandro) na lista, no ranking e no histórico. A foto também vai para os cards da live." }));
    const add = el("form", { class: "el-add", onsubmit: async e => { e.preventDefault(); const i = e.target.querySelector("input"); const n = (o.limpa ? o.limpa(i.value) : i.value.trim()); if (n.length < 2) return;
      const c = canon(n); if (dadosDe(c) && !dadosDe(c).oculto) { toast(c + " já está no elenco."); return; }
      if (await salvar(chave(c), { nome: c, criado: Date.now(), oculto: false }, c + " entrou no elenco.")) i.value = ""; } },
      el("input", { maxlength: 40, placeholder: "Nome do atleta", "aria-label": "Novo atleta no elenco", autocomplete: "off" }), el("button", { type: "submit" }, "+ Atleta"));
    det.append(add);
    const busc = el("input", { class: "el-busca", type: "search", placeholder: "Procurar no elenco", value: busca, "aria-label": "Procurar no elenco", oninput: e => { busca = e.target.value; pintar(); } });
    const ul = el("ul", { class: "el-lista" });
    det.append(busc, ul);
    function pintar() {
      ul.textContent = "";
      const q = chave(busca);
      xs.filter(x => !busca.trim() || chave(x.nome).includes(q)).forEach(x => {
        const a = dadosDe(x.nome) || {}, inp = el("input", { type: "file", accept: "image/*", hidden: true, onchange: e => enviarFoto(x, e.target.files[0]) });
        const li = el("li", null,
          el("button", { type: "button", class: "el-foto" + (a.mini ? " tem" : ""), title: "Foto de " + x.nome, "aria-label": (a.mini ? "Trocar a foto de " : "Pôr foto de ") + x.nome, onclick: () => inp.click() }, avatar(x.nome, "el-g"), el("span", { class: "el-cam", text: "📷" })), inp,
          el("div", { class: "el-info" }, el("b", { text: x.nome }), el("span", { class: "sub", text: (a.apelidos && a.apelidos.length ? "também: " + a.apelidos.join(", ") : "") + (!x.cad ? " · entrou pela lista" : "") })),
          el("button", { type: "button", class: "ghost el-mini", onclick: () => { editando = editando === x.k ? null : x.k; pintar(); } }, editando === x.k ? "Fechar" : "Editar"));
        ul.append(li);
        if (editando === x.k) ul.append(el("li", { class: "el-ed" }, el("form", { onsubmit: async e => { e.preventDefault(); const f = e.target;
            const nome = (o.limpa ? o.limpa(f.n.value) : f.n.value.trim()), aps = f.ap.value.split(",").map(s => (o.limpa ? o.limpa(s) : s.trim())).filter(s => s.length >= 2 && chave(s) !== chave(nome));
            if (nome.length < 2) { toast("Digite o nome."); return; }
            if (await salvar(x.k, { nome, apelidos: aps, oculto: false }, "Elenco atualizado.")) { editando = null; } } },
          el("label", null, "Nome", el("input", { name: "n", value: x.nome, maxlength: 40 })),
          el("label", null, "Outros nomes (apelidos), separados por vírgula", el("input", { name: "ap", value: (a.apelidos || []).join(", "), maxlength: 120, placeholder: "Ex.: Dida, Lê" })),
          el("div", { class: "el-acoes" }, el("button", { type: "submit" }, "Salvar"),
            a.mini && el("button", { type: "button", class: "ghost", onclick: () => salvar(x.k, { nome: x.nome, mini: null }, "Foto tirada.") }, "Tirar foto"),
            el("button", { type: "button", class: "danger", onclick: () => { editando = null; salvar(x.k, { nome: x.nome, oculto: true }, x.nome + " saiu do elenco (as presenças continuam no ranking)."); } }, "Tirar do elenco")))));
      });
    }
    pintar();
    if (escondidos.length) det.append(el("details", { class: "el-esc" }, el("summary", null, "Fora do elenco (" + escondidos.length + ")"),
      escondidos.map(([k, a]) => el("div", { class: "el-escl" }, el("span", { text: a.nome }), el("button", { type: "button", class: "ghost el-mini", onclick: () => salvar(k, { oculto: false }, a.nome + " voltou ao elenco.") }, "Voltar")))));
    return det;
  }

  // imagem da lista com as fotos (para mandar no grupo do WhatsApp pelo compartilhar do celular)
  async function imagemLista(texto, linhas, o = {}) {
    const css = getComputedStyle(document.documentElement), v = (n, d) => (css.getPropertyValue(n) || "").trim() || d;
    const cor = { bg: v("--bg", "#111"), sup: v("--surface", "#1c1c1e"), fg: v("--fg", "#fff"), mut: v("--muted", "#aaa"), ac: v("--accent", "#d81f2a"), lin: v("--line", "#333") };
    const ls = String(texto).split("\n").map(l => l.replace(/\*/g, "").trim());
    const iC = ls.findIndex(l => /Confirmados/.test(l)), cab = o.cab || ls.slice(0, iC < 0 ? 4 : iC).filter(Boolean), rod = o.rodape != null ? o.rodape : ls.find(l => /Confirme/.test(l)) || "";
    const W = 1080, P = 56, LH = 104, topo = 150 + cab.length * 46, H = topo + 70 + Math.max(1, linhas.length) * LH + (rod ? 120 : 50);
    const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
    const fonte = (px, peso) => peso + " " + px + "px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
    const img = src => new Promise(ok => { if (!src) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
    g.fillStyle = cor.bg; g.fillRect(0, 0, W, H);
    g.fillStyle = cor.ac; g.fillRect(0, 0, W, 14);
    const logo = await img((document.querySelector('link[rel="apple-touch-icon"]') || {}).href);
    if (logo) { g.save(); g.beginPath(); g.arc(P + 50, 100, 50, 0, 7); g.clip(); g.drawImage(logo, P, 50, 100, 100); g.restore(); }
    let y = 78; const x0 = logo ? P + 130 : P;
    cab.forEach((l, i) => { g.fillStyle = i === 0 ? cor.fg : i === 1 ? cor.ac : cor.mut; g.font = fonte(i === 0 ? 40 : i === 1 ? 34 : 30, i < 2 ? "800" : "500"); g.fillText(l, i < 2 ? x0 : P, y, W - (i < 2 ? x0 : P) - P); y += i === 1 ? 70 : 46; });
    y = Math.max(y, topo) ; g.fillStyle = cor.fg; g.font = fonte(34, "800"); g.fillText(o.secao || "✅ Confirmados (" + linhas.length + ")", P, y); y += 30;
    for (let i = 0; i < linhas.length; i++) {
      const r = linhas[i], yy = y + i * LH;
      g.fillStyle = i % 2 ? cor.bg : cor.sup; g.beginPath(); g.roundRect ? g.roundRect(P - 16, yy, W - 2 * P + 32, LH - 12, 18) : g.rect(P - 16, yy, W - 2 * P + 32, LH - 12); g.fill();
      const cy = yy + (LH - 12) / 2;
      g.fillStyle = cor.ac; g.font = fonte(34, "800"); g.textAlign = "right"; g.fillText(r.pos != null ? String(r.pos) : String(i + 1), P + 40, cy + 12); g.textAlign = "left";
      const cx = P + 100, R = 38, m = await img(miniDeNome(r.nome));
      g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.closePath();
      if (m) { g.clip(); g.drawImage(m, cx - R, cy - R, 2 * R, 2 * R); }
      else { g.fillStyle = corDe(canon(r.nome)); g.fill(); g.fillStyle = "#fff"; g.font = fonte(28, "800"); g.textAlign = "center"; g.fillText(iniciais(canon(r.nome)), cx, cy + 10); g.textAlign = "left"; }
      g.restore();
      let dir = W - P;
      if (r.extra) { g.fillStyle = cor.mut; g.font = fonte(30, "600"); g.textAlign = "right"; g.fillText(r.extra, W - P, cy + 11); g.textAlign = "left"; dir -= g.measureText(r.extra).width + 24; }
      g.fillStyle = r.faltou ? cor.mut : cor.fg; g.font = fonte(38, "700"); g.fillText(r.nome + (r.faltou ? "  🙈" : ""), cx + R + 26, cy + 13, dir - cx - R - 26);
    }
    if (rod) { g.fillStyle = cor.mut; g.font = fonte(28, "500"); g.fillText(rod, P, H - 50, W - 2 * P); }
    return await new Promise(ok => c.toBlob(ok, "image/png"));
  }

  return { canon, avatar, mini: n => miniDeNome(n) || null, lista, seletor, gerenciar, autoCadastrar, imagemLista, carregou: () => carregou, chave };
}
