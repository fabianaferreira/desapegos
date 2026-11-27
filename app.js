(function () {
  const cfg = window.DESAPEGOS_CONFIG || {};
  const $ = (s) => document.querySelector(s);

  const EXEMPLO = [
    { nome: "Exemplo: Cadeira de madeira", preco: "150", preco_original: "400", descricao: "Item de exemplo. Configure o link da planilha no config.js.", fotos: "", status: "Disponível", categoria: "Móveis", estado: "Usado, bom estado" },
    { nome: "Exemplo: Luminária", preco: "80", descricao: "Outro item de exemplo.", fotos: "", status: "Vendido", categoria: "Decoração" },
  ];

  // ---------- CSV ----------
  function parseCSV(txt) {
    const rows = []; let row = [], cell = "", q = false;
    for (let i = 0; i < txt.length; i++) {
      const c = txt[i];
      if (q) {
        if (c === '"') { if (txt[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && txt[i + 1] === "\n") i++;
        row.push(cell); rows.push(row); row = []; cell = "";
      } else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  const chave = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  const ALIAS = { item: "nome", titulo: "nome", valor: "preco", preco_r: "preco", foto: "fotos", imagens: "fotos", imagem: "fotos", situacao: "status", descricao_do_item: "descricao", preco_novo: "preco_original", valor_original: "preco_original" };

  function paraItens(rows) {
    const cab = rows.shift().map((h) => { const k = chave(h); return ALIAS[k] || k; });
    return rows
      .map((r) => Object.fromEntries(cab.map((h, i) => [h, (r[i] || "").trim()])))
      .filter((o) => o.nome);
  }

  // ---------- helpers ----------
  function urlFoto(u) {
    u = u.trim(); if (!u) return null;
    const m = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/) || u.match(/[?&]id=([\w-]{20,})/);
    if (m && /google/.test(u)) return "https://lh3.googleusercontent.com/d/" + m[1] + "=w1200";
    return u;
  }
  function numero(v) {
    if (!v) return null;
    let s = String(v).replace(/[^\d,.-]/g, "");
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    const n = parseFloat(s); return isNaN(n) ? null : n;
  }
  const brl = (n) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: n % 1 ? 2 : 0 });
  function statusDe(s) {
    const k = chave(s || "");
    if (k.startsWith("vend")) return "vendido";
    if (k.startsWith("reserv")) return "reservado";
    return "disponivel";
  }
  const ROTULO = { disponivel: "Disponível", reservado: "Reservado", vendido: "Vendido" };
  const ORDEM = { disponivel: 0, reservado: 1, vendido: 2 };
  function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

  // ---------- visor de fotos ----------
  let galeria = [], idx = 0;
  const visor = $("#visor"), vimg = visor.querySelector("img");
  function abrir(fotos, i) { galeria = fotos; idx = i; mostrar(); visor.hidden = false; }
  function mostrar() { vimg.src = galeria[idx]; visor.querySelectorAll(".visor-nav").forEach((b) => (b.style.display = galeria.length > 1 ? "" : "none")); }
  function passo(d) { idx = (idx + d + galeria.length) % galeria.length; mostrar(); }
  visor.querySelector(".visor-fechar").onclick = () => (visor.hidden = true);
  visor.querySelector(".ant").onclick = () => passo(-1);
  visor.querySelector(".prox").onclick = () => passo(1);
  visor.addEventListener("click", (e) => { if (e.target === visor) visor.hidden = true; });
  document.addEventListener("keydown", (e) => { if (visor.hidden) return; if (e.key === "Escape") visor.hidden = true; if (e.key === "ArrowLeft") passo(-1); if (e.key === "ArrowRight") passo(1); });

  // ---------- render ----------
  function card(it) {
    const st = statusDe(it.status);
    const c = el("article", "card " + st);
    const fotos = (it.fotos || "").split(/[\s,;]+/).map(urlFoto).filter(Boolean);
    const box = el("div", "fotos");
    if (fotos.length) {
      const tr = el("div", "trilho");
      fotos.forEach((f, i) => { const im = el("img"); im.loading = "lazy"; im.src = f; im.alt = it.nome; im.onclick = () => abrir(fotos, i); tr.appendChild(im); });
      box.appendChild(tr);
      if (fotos.length > 1) {
        const ct = el("span", "contador", "1/" + fotos.length); box.appendChild(ct);
        tr.addEventListener("scroll", () => { ct.textContent = Math.round(tr.scrollLeft / tr.clientWidth) + 1 + "/" + fotos.length; }, { passive: true });
      }
    } else box.appendChild(el("div", "semfoto", "Sem foto"));
    box.appendChild(el("span", "selo " + st, ROTULO[st]));
    c.appendChild(box);

    const corpo = el("div", "corpo");
    corpo.appendChild(el("h2", null, it.nome));
    const p = numero(it.preco), po = numero(it.preco_original);
    if (p != null || it.preco) {
      const pe = el("div", "preco", p != null ? brl(p) : it.preco);
      if (po && p != null && po > p) { const s = el("s", null, brl(po)); s.title = "Preço original"; pe.appendChild(s); }
      corpo.appendChild(pe);
    }
    if (it.descricao) corpo.appendChild(el("p", "desc", it.descricao));
    const meta = [it.estado, it.medidas, it.categoria].filter(Boolean).join(" · ");
    if (meta) corpo.appendChild(el("div", "meta", meta));
    if (cfg.whatsapp && st !== "vendido") {
      const a = el("a", "botao", "Tenho interesse");
      a.href = "https://wa.me/" + cfg.whatsapp.replace(/\D/g, "") + "?text=" + encodeURIComponent("Oi! Tenho interesse no desapego: " + it.nome);
      a.target = "_blank"; a.rel = "noopener";
      corpo.appendChild(a);
    }
    c.appendChild(corpo);
    return c;
  }

  let itens = [], catAtiva = "Todos";
  function desenhar() {
    const ocultar = $("#ocultarVendidos").checked;
    const lista = $("#lista"); lista.innerHTML = "";
    const vis = itens.filter((it) => (catAtiva === "Todos" || it.categoria === catAtiva) && !(ocultar && statusDe(it.status) === "vendido"));
    vis.forEach((it) => lista.appendChild(card(it)));
    $("#aviso").textContent = vis.length ? "" : "Nenhum item por aqui.";
    $("#aviso").hidden = !!vis.length;
  }
  function chips() {
    const cats = [...new Set(itens.map((i) => i.categoria).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
    const box = $("#categorias"); box.innerHTML = "";
    if (cats.length < 2) return;
    ["Todos", ...cats].forEach((c) => {
      const b = el("button", "chip" + (c === catAtiva ? " ativo" : ""), c);
      b.onclick = () => { catAtiva = c; chips(); desenhar(); };
      box.appendChild(b);
    });
  }

  // ---------- início ----------
  if (cfg.titulo) { $("#titulo").textContent = cfg.titulo; document.title = cfg.titulo; }
  $("#subtitulo").textContent = cfg.subtitulo || "";
  $("#ocultarVendidos").onchange = desenhar;

  async function carregar() {
    try {
      if (!cfg.csvUrl) return EXEMPLO;
      const u = cfg.csvUrl + (cfg.csvUrl.includes("?") ? "&" : "?") + "_=" + Date.now();
      const r = await fetch(u, { cache: "no-store" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      return paraItens(parseCSV(await r.text()));
    } catch (e) {
      console.error(e);
      $("#aviso").textContent = "Não consegui carregar a planilha agora. Tente recarregar a página.";
      return null;
    }
  }
  carregar().then((d) => {
    if (!d) return;
    itens = d.map((it, i) => ({ ...it, _i: i })).sort((a, b) => ORDEM[statusDe(a.status)] - ORDEM[statusDe(b.status)] || a._i - b._i);
    chips(); desenhar();
  });
})();
