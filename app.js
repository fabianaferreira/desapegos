(function () {
  const cfg = window.DESAPEGOS_CONFIG || {};
  const $ = (s) => document.querySelector(s);

  const EXEMPLO = [
    { Nome: "Exemplo: Cadeira de madeira", "Preço": "150", "Preço original": "400", "Descrição": "Item de exemplo. Configure o link da planilha no config.js.", Status: "Disponível", Categoria: "Móveis", Estado: "Usado, bom estado" },
    { Nome: "Exemplo: Luminária", "Preço": "80", "Descrição": "Outro item de exemplo.", Status: "Vendido", Categoria: "Decoração" },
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
  const CONHECIDAS = ["nome", "preco", "preco_original", "descricao", "fotos", "status", "categoria"];

  // Cada item: campos normalizados + "extras" (outras colunas, com o nome original do cabeçalho)
  function paraItens(rows) {
    const cab = rows.shift().map((h) => ({ rotulo: h.trim(), k: ALIAS[chave(h)] || chave(h) }));
    return rows.map((r) => {
      const o = { extras: [] };
      cab.forEach((h, i) => {
        const v = (r[i] || "").trim();
        if (!h.k || h.k.startsWith("pasta")) return;
        if (CONHECIDAS.includes(h.k)) o[h.k] = v;
        else if (v) o.extras.push([h.rotulo, v]);
      });
      return o;
    }).filter((o) => o.nome);
  }
  const deObjetos = (arr) => { const cab = Object.keys(Object.assign({}, ...arr)); return paraItens([cab, ...arr.map((o) => cab.map((c) => o[c] || ""))]); };

  // ---------- helpers ----------
  function urlFoto(u) {
    u = u.trim(); if (!u) return null;
    const m = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/) || u.match(/[?&]id=([\w-]{20,})/);
    if (m && /google/.test(u)) return "https://lh3.googleusercontent.com/d/" + m[1] + "=w1600";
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
  const slugify = (s) => chave(s).replace(/_/g, "-") || "item";
  function zap(it) {
    if (!cfg.whatsapp) return null;
    const link = location.href.split("#")[0] + "#/item/" + it.slug;
    return "https://wa.me/" + cfg.whatsapp.replace(/\D/g, "") + "?text=" + encodeURIComponent("Oi! Tenho interesse no desapego: " + it.nome + "\n" + link);
  }
  function precoEl(it) {
    const p = numero(it.preco), po = numero(it.preco_original);
    if (p == null && !it.preco) return null;
    const pe = el("div", "preco", p != null ? brl(p) : it.preco);
    if (po && p != null && po > p) {
      const s = el("s", null, brl(po)); s.title = "Preço original"; pe.appendChild(s);
      pe.appendChild(el("span", "desconto", "-" + Math.round((1 - p / po) * 100) + "%"));
    }
    return pe;
  }

  // ---------- carrossel ----------
  function carrossel(fotos, { st, alt, aoClicar, miniaturas } = {}) {
    const box = el("div", "carrossel");
    const ret = { box, ir: () => {} };
    if (st) box.appendChild(el("span", "selo " + st, ROTULO[st]));
    if (!fotos.length) { box.appendChild(el("div", "semfoto", "Sem foto")); return ret; }
    const tr = el("div", "trilho");
    fotos.forEach((f, i) => {
      const im = el("img"); im.loading = i ? "lazy" : "eager"; im.src = f; im.alt = alt || ""; im.draggable = false;
      im.addEventListener("click", (e) => { if (aoClicar) { e.preventDefault(); aoClicar(i); } });
      tr.appendChild(im);
    });
    box.appendChild(tr);
    let atual = 0, pontos = [], minis = [];
    const ir = (i) => { i = Math.max(0, Math.min(fotos.length - 1, i)); tr.scrollTo({ left: i * tr.clientWidth, behavior: "smooth" }); };
    ret.ir = ir;
    if (fotos.length > 1) {
      const mk = (cls, txt, d, lbl) => {
        const b = el("button", "seta " + cls, txt); b.type = "button"; b.setAttribute("aria-label", lbl);
        b.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); ir(atual + d); });
        box.appendChild(b); return b;
      };
      const ant = mk("ant", "‹", -1, "Foto anterior"), prox = mk("prox", "›", 1, "Próxima foto");
      const pts = el("div", "pontos"); pontos = fotos.map(() => pts.appendChild(el("i"))); box.appendChild(pts);
      if (miniaturas) {
        minis = fotos.map((f, i) => {
          const b = el("button"); b.type = "button"; b.setAttribute("aria-label", "Foto " + (i + 1));
          const im = el("img"); im.src = f; im.alt = ""; im.loading = "lazy"; b.appendChild(im);
          b.onclick = () => ir(i); miniaturas.appendChild(b); return b;
        });
      }
      const atualizar = () => {
        atual = Math.round(tr.scrollLeft / Math.max(1, tr.clientWidth));
        ant.disabled = atual === 0; prox.disabled = atual === fotos.length - 1;
        pontos.forEach((p, i) => p.classList.toggle("on", i === atual));
        minis.forEach((m, i) => m.classList.toggle("on", i === atual));
      };
      tr.addEventListener("scroll", atualizar, { passive: true });
      requestAnimationFrame(atualizar);
    }
    return ret;
  }

  // ---------- visor (zoom) ----------
  let galeria = [], idx = 0;
  const visor = $("#visor"), vimg = visor.querySelector("img");
  function abrirVisor(fotos, i) { galeria = fotos; idx = i; mostrar(); visor.hidden = false; }
  function mostrar() { vimg.src = galeria[idx]; visor.querySelectorAll(".visor-nav").forEach((b) => (b.style.display = galeria.length > 1 ? "" : "none")); }
  function passo(d) { idx = (idx + d + galeria.length) % galeria.length; mostrar(); }
  visor.querySelector(".visor-fechar").onclick = () => (visor.hidden = true);
  visor.querySelector(".ant").onclick = () => passo(-1);
  visor.querySelector(".prox").onclick = () => passo(1);
  visor.addEventListener("click", (e) => { if (e.target === visor) visor.hidden = true; });

  // ---------- lista ----------
  function card(it) {
    const c = el("article", "card " + it.st);
    const a = el("a", "card-link"); a.href = "#/item/" + it.slug;
    a.appendChild(carrossel(it.fotosUrls, { st: it.st, alt: it.nome }).box);
    const corpo = el("div", "corpo");
    corpo.appendChild(el("h2", null, it.nome));
    const pe = precoEl(it); if (pe) corpo.appendChild(pe);
    if (it.descricao) corpo.appendChild(el("p", "resumo", it.descricao));
    const meta = [it.categoria, ...it.extras.slice(0, 1).map((e) => e[1])].filter(Boolean).join(" · ");
    if (meta) corpo.appendChild(el("div", "meta", meta));
    corpo.appendChild(el("span", "ver", "Ver detalhes →"));
    a.appendChild(corpo); c.appendChild(a);
    return c;
  }

  let itens = [], catAtiva = "Todos";
  function desenharLista() {
    const ocultar = $("#ocultarVendidos").checked;
    const lista = $("#lista"); lista.innerHTML = "";
    const vis = itens.filter((it) => (catAtiva === "Todos" || it.categoria === catAtiva) && !(ocultar && it.st === "vendido"));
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
      b.onclick = () => { catAtiva = c; chips(); desenharLista(); };
      box.appendChild(b);
    });
  }

  // ---------- página do produto ----------
  function paginaProduto(it) {
    const v = $("#vistaProduto"); v.innerHTML = "";
    const volta = el("a", "voltar", "← Todos os desapegos"); volta.href = "#/"; v.appendChild(volta);
    const grid = el("div", "produto-grid");

    const gal = el("div", "galeria");
    const minis = el("div", "miniaturas");
    const car = carrossel(it.fotosUrls, { alt: it.nome, aoClicar: (i) => abrirVisor(it.fotosUrls, i), miniaturas: minis });
    gal.appendChild(car.box); if (it.fotosUrls.length > 1) gal.appendChild(minis);
    grid.appendChild(gal);

    const info = el("div", "info");
    if (it.categoria) info.appendChild(el("div", "categoria", it.categoria));
    info.appendChild(el("h2", null, it.nome));
    const pe = precoEl(it); if (pe) info.appendChild(pe);
    info.appendChild(el("span", "estado-tag " + it.st, ROTULO[it.st]));

    const acoes = el("div", "acoes");
    const z = zap(it);
    if (z && it.st !== "vendido") {
      const a = el("a", "botao zap", "Tenho interesse"); a.href = z; a.target = "_blank"; a.rel = "noopener"; acoes.appendChild(a);
    }
    const comp = el("button", "botao sec", "Compartilhar"); comp.type = "button";
    comp.onclick = async () => {
      const url = location.href;
      try { if (navigator.share) await navigator.share({ title: it.nome, url }); else { await navigator.clipboard.writeText(url); comp.textContent = "Link copiado!"; setTimeout(() => (comp.textContent = "Compartilhar"), 2000); } } catch (e) {}
    };
    acoes.appendChild(comp);
    info.appendChild(acoes);
    if (it.st === "vendido") info.appendChild(el("div", "vendido-aviso", "Este item já foi vendido."));
    else if (INFOS.length) {
      const ul = el("ul", "infos-produto");
      INFOS.forEach(([ic, t]) => ul.appendChild(el("li", null, ic + " " + t)));
      info.appendChild(ul);
    }

    if (it.descricao) {
      const b = el("section", "bloco"); b.appendChild(el("h3", null, "Descrição")); b.appendChild(el("p", null, it.descricao)); info.appendChild(b);
    }
    if (it.extras.length) {
      const b = el("section", "bloco"); b.appendChild(el("h3", null, "Detalhes"));
      const t = el("table", "detalhes");
      it.extras.forEach(([k, val]) => { const tr = el("tr"); tr.appendChild(el("th", null, k)); tr.appendChild(el("td", null, val)); t.appendChild(tr); });
      b.appendChild(t); info.appendChild(b);
    }
    grid.appendChild(info);
    v.appendChild(grid);
    return car;
  }

  // ---------- rotas ----------
  let carAtual = null;
  function rota() {
    const m = location.hash.match(/^#\/item\/(.+)$/);
    const it = m && itens.find((i) => i.slug === decodeURIComponent(m[1]));
    $("#vistaLista").hidden = !!it; $("#vistaProduto").hidden = !it;
    document.body.classList.toggle("em-produto", !!it);
    visor.hidden = true;
    if (it) { carAtual = paginaProduto(it); document.title = it.nome + " · " + (cfg.titulo || "Desapegos"); window.scrollTo(0, 0); }
    else { carAtual = null; document.title = cfg.titulo || "Desapegos"; }
  }
  window.addEventListener("hashchange", rota);
  document.addEventListener("keydown", (e) => {
    if (!visor.hidden) { if (e.key === "Escape") visor.hidden = true; if (e.key === "ArrowLeft") passo(-1); if (e.key === "ArrowRight") passo(1); return; }
    if (e.key === "Escape" && carAtual) location.hash = "#/";
  });

  // ---------- início ----------
  if (cfg.titulo) $("#titulo").textContent = cfg.titulo;
  $("#subtitulo").textContent = cfg.subtitulo || "";
  const INFOS = [["📍", cfg.local], ["📦", cfg.retirada]].filter((i) => i[1]);
  INFOS.forEach(([ic, t]) => { const li = el("li"); li.appendChild(el("span", null, ic)); li.appendChild(document.createTextNode(" " + t)); $("#infos").appendChild(li); });
  $("#ocultarVendidos").onchange = desenharLista;

  async function carregar() {
    try {
      if (!cfg.csvUrl) return deObjetos(EXEMPLO);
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
    const usados = {};
    itens = d.map((it, i) => {
      let s = slugify(it.nome); usados[s] = (usados[s] || 0) + 1; if (usados[s] > 1) s += "-" + usados[s];
      return { ...it, _i: i, slug: s, st: statusDe(it.status), fotosUrls: (it.fotos || "").split(/[\s,;]+/).map(urlFoto).filter(Boolean) };
    }).sort((a, b) => ORDEM[a.st] - ORDEM[b.st] || a._i - b._i);
    chips(); desenharLista(); rota();
  });
})();
