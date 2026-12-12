/* Grant Writing Studio — results dashboard (vector charts).
   Every graphic is SVG drawn from the run's own numbers, so it stays sharp
   on any display (HiDPI / 4K) and reflects exactly what the documents say.
   Accessibility: each figure has a caption, a legend for multi-series
   charts, a data-table view, keyboard-focusable marks, and text that uses
   ink tokens rather than series colors. */

"use strict";
const Charts = (function () {
  const NS = "http://www.w3.org/2000/svg";
  const money = v => "$" + Math.round(v).toLocaleString("en-US");
  const compact = v => {
    const a = Math.abs(v);
    if (a >= 1e6) return "$" + (v / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
    if (a >= 1e3) return "$" + Math.round(v / 1e3) + "k";
    return "$" + Math.round(v);
  };
  const el = (tag, attrs, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const h = (tag, cls, text, parent) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  };

  /* ---- shared tooltip ---- */
  let tip;
  function tooltip() {
    if (!tip) { tip = h("div", "viz-tooltip"); tip.setAttribute("role", "presentation"); document.body.appendChild(tip); }
    return tip;
  }
  function showTip(title, rows, x, y) {
    const t = tooltip();
    t.innerHTML = "";
    h("div", "t", title, t);
    for (const r of rows) {
      const row = h("div", "row", null, t);
      const key = h("span", "key", null, row);
      key.style.background = r.color;
      h("span", null, r.label, row);
      h("strong", null, r.value, row);
    }
    t.classList.add("show");
    moveTip(x, y);
  }
  function moveTip(x, y) {
    const t = tooltip();
    const w = t.offsetWidth, hh = t.offsetHeight;
    let left = x + 14, top = y + 14;
    if (left + w > window.innerWidth - 8) left = x - w - 14;
    if (top + hh > window.innerHeight - 8) top = y - hh - 14;
    t.style.left = left + "px"; t.style.top = top + "px";
  }
  function hideTip() { if (tip) tip.classList.remove("show"); }

  function figure(title, sub, wide) {
    const f = h("figure", "chart" + (wide ? " wide" : ""));
    h("figcaption", null, title, f);
    if (sub) h("p", "sub", sub, f);
    return f;
  }
  function dataTable(fig, caption, head, rows) {
    const d = h("details", null, null, fig);
    h("summary", null, "Show data table", d);
    const t = h("table", null, null, d);
    h("caption", "visually-hidden", caption, t);
    const tr = h("tr", null, null, h("thead", null, null, t));
    for (const c of head) { const th = h("th", null, c, tr); th.scope = "col"; }
    const tb = h("tbody", null, null, t);
    for (const r of rows) { const row = h("tr", null, null, tb); r.forEach(c => h("td", null, c, row)); }
  }
  function legend(fig, items, swatch) {
    const ul = h("ul", "legend", null, fig);
    for (const it of items) {
      const li = h("li", null, null, ul);
      const k = h("span", "key" + (swatch ? " swatch" : ""), null, li);
      k.style.background = it.color;
      h("span", null, it.label, li);
    }
  }
  const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  /* ---- stat tiles ---- */
  function stats(container, fc, budget, readiness, docCount) {
    const y = fc.years, y1 = y[0], y3 = y[2];
    const wrap = h("div", "stats", null, container);
    const tile = (label, value, delta, i) => {
      const s = h("div", "stat", null, wrap);
      s.style.animationDelay = (i * 70) + "ms";
      h("span", "label", label, s);
      h("span", "value", value, s);
      if (delta) h("span", "delta", delta, s);
    };
    tile("Grant requested", money(fc.assumptions.grant_target), "Year 1 award in the forecast", 0);
    tile("Participants, Year 3", y3.participants_served.toLocaleString(),
      "from " + y1.participants_served.toLocaleString() + " in Year 1", 1);
    tile("Earned revenue, Year 3", money(y3.program_revenue + y3.merch_revenue),
      "program + merchandise, excluding the grant", 2);
    tile("Readiness", readiness.ready + " / " + readiness.total, "registrations and documents in place", 3);
    tile("Documents", String(docCount), "ready to download below", 4);
  }

  /* ---- forecast line chart ---- */
  function forecastChart(container, fc) {
    const y = fc.years;
    const series = [
      { key: "program_revenue", label: "Program revenue", color: css("--series-1") },
      { key: "merch_revenue", label: "Merchandise revenue", color: css("--series-2") },
      { key: "total_expenses", label: "Total expenses", color: css("--series-3") },
    ];
    const fig = figure("Three-year forecast", "Earned revenue versus expenses, from the printed assumptions (grant excluded)", true);
    const W = 720, H = 300, m = { t: 20, r: 140, b: 36, l: 56 };
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img",
      "aria-label": "Line chart of program revenue, merchandise revenue, and total expenses over three years" }, fig);
    const maxV = Math.max(1, ...series.flatMap(s => y.map(r => r[s.key])));
    const niceMax = niceCeil(maxV);
    const xs = i => m.l + (i / (y.length - 1)) * (W - m.l - m.r);
    const ys = v => m.t + (1 - v / niceMax) * (H - m.t - m.b);
    // grid + y labels
    const ticks = 4;
    for (let t = 0; t <= ticks; t++) {
      const v = niceMax * t / ticks, yy = ys(v);
      el("line", { x1: m.l, x2: W - m.r, y1: yy, y2: yy, class: t === 0 ? "axis" : "grid" }, svg);
      el("text", { x: m.l - 8, y: yy + 4, "text-anchor": "end" }, svg).textContent = compact(v);
    }
    y.forEach((r, i) => { el("text", { x: xs(i), y: H - m.b + 20, "text-anchor": "middle" }, svg).textContent = "Year " + r.year; });
    // lines + dots + end labels
    const endLabels = [];
    series.forEach(s => {
      const d = y.map((r, i) => (i ? "L" : "M") + xs(i).toFixed(1) + " " + ys(r[s.key]).toFixed(1)).join(" ");
      const path = el("path", { d, class: "line", stroke: s.color }, svg);
      const len = path.getTotalLength ? path.getTotalLength() : 0;
      if (len) {
        path.style.strokeDasharray = len; path.style.strokeDashoffset = len;
        path.style.transition = "stroke-dashoffset 1.1s ease";
        requestAnimationFrame(() => requestAnimationFrame(() => { path.style.strokeDashoffset = 0; }));
      }
      y.forEach((r, i) => el("circle", { cx: xs(i), cy: ys(r[s.key]), r: 4.5, fill: s.color, class: "dot" }, svg));
      endLabels.push({ y: ys(y[y.length - 1][s.key]), text: s.label + "  " + compact(y[y.length - 1][s.key]) });
    });
    // collision-avoid end labels
    endLabels.sort((a, b) => a.y - b.y);
    for (let i = 1; i < endLabels.length; i++) if (endLabels[i].y - endLabels[i - 1].y < 14) endLabels[i].y = endLabels[i - 1].y + 14;
    endLabels.forEach(l => { el("text", { x: W - m.r + 10, y: l.y + 4, class: "end-label" }, svg).textContent = l.text; });
    // crosshair + hit bands
    const cross = el("line", { class: "crosshair", y1: m.t, y2: H - m.b, x1: 0, x2: 0, opacity: 0 }, svg);
    const bandW = (W - m.l - m.r) / (y.length - 1);
    y.forEach((r, i) => {
      const x0 = Math.max(m.l, xs(i) - bandW / 2), x1 = Math.min(W - m.r, xs(i) + bandW / 2);
      const hit = el("rect", { x: x0, y: m.t, width: x1 - x0, height: H - m.t - m.b, class: "hit", tabindex: 0,
        "aria-label": `Year ${r.year}: ` + series.map(s => s.label + " " + money(r[s.key])).join(", ") }, svg);
      const show = (ev) => {
        cross.setAttribute("x1", xs(i)); cross.setAttribute("x2", xs(i)); cross.setAttribute("opacity", 1);
        const p = ev && ev.clientX != null ? ev : hit.getBoundingClientRect();
        const cx = ev && ev.clientX != null ? ev.clientX : p.left + p.width / 2;
        const cy = ev && ev.clientY != null ? ev.clientY : p.top + 20;
        showTip("Year " + r.year, series.map(s => ({ label: s.label, color: s.color, value: money(r[s.key]) })), cx, cy);
      };
      const hide = () => { cross.setAttribute("opacity", 0); hideTip(); };
      hit.addEventListener("mouseenter", show); hit.addEventListener("mousemove", e => moveTip(e.clientX, e.clientY));
      hit.addEventListener("mouseleave", hide); hit.addEventListener("focus", show); hit.addEventListener("blur", hide);
    });
    legend(fig, series);
    dataTable(fig, "Three-year forecast", ["Line", "Year 1", "Year 2", "Year 3"],
      series.map(s => [s.label, ...y.map(r => money(r[s.key]))]).concat([["Grant revenue", ...y.map(r => money(r.grant_revenue))], ["Net", ...y.map(r => money(r.net))]]));
    container.appendChild(fig);
  }

  /* ---- participants bar chart (single series) ---- */
  function participantsChart(container, fc) {
    const y = fc.years, color = css("--series-1");
    const fig = figure("Participants served", "Reach per year at the stated growth rate");
    const W = 560, H = 300, m = { t: 28, r: 16, b: 40, l: 56 };
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Bar chart of participants served per year" }, fig);
    const maxV = niceCeil(Math.max(1, ...y.map(r => r.participants_served)));
    const ys = v => m.t + (1 - v / maxV) * (H - m.t - m.b);
    for (let t = 0; t <= 4; t++) {
      const v = maxV * t / 4, yy = ys(v);
      el("line", { x1: m.l, x2: W - m.r, y1: yy, y2: yy, class: t === 0 ? "axis" : "grid" }, svg);
      el("text", { x: m.l - 8, y: yy + 4, "text-anchor": "end" }, svg).textContent = Math.round(v).toLocaleString();
    }
    const slot = (W - m.l - m.r) / y.length, bw = Math.min(96, slot * 0.5);
    y.forEach((r, i) => {
      const x = m.l + slot * i + (slot - bw) / 2, top = ys(r.participants_served), hgt = H - m.b - top;
      const bar = el("rect", { x, y: H - m.b, width: bw, height: 0, fill: color, class: "bar", tabindex: 0,
        "aria-label": `Year ${r.year}: ${r.participants_served.toLocaleString()} participants` }, svg);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        bar.style.transition = "y 0.8s ease, height 0.8s ease"; bar.setAttribute("y", top); bar.setAttribute("height", hgt);
      }));
      el("text", { x: x + bw / 2, y: H - m.b + 20, "text-anchor": "middle" }, svg).textContent = "Year " + r.year;
      if (i === y.length - 1) el("text", { x: x + bw / 2, y: top - 8, "text-anchor": "middle", class: "end-label" }, svg).textContent = r.participants_served.toLocaleString();
      const show = ev => { const b = bar.getBoundingClientRect();
        showTip("Year " + r.year, [{ label: "Participants", color, value: r.participants_served.toLocaleString() }],
          ev.clientX != null ? ev.clientX : b.left + b.width / 2, ev.clientY != null ? ev.clientY : b.top); };
      bar.addEventListener("mouseenter", show); bar.addEventListener("mousemove", e => moveTip(e.clientX, e.clientY));
      bar.addEventListener("mouseleave", hideTip); bar.addEventListener("focus", show); bar.addEventListener("blur", hideTip);
    });
    dataTable(fig, "Participants served", ["Year", "Participants"], y.map(r => ["Year " + r.year, r.participants_served.toLocaleString()]));
    container.appendChild(fig);
  }

  /* ---- budget segmented bar ---- */
  function budgetChart(container, budget) {
    const lines = budget.lines.filter(l => l.amount > 0);
    const total = lines.reduce((s, l) => s + l.amount, 0) || 1;
    const colors = [1, 2, 3, 4, 5, 6, 7, 8].map(i => css("--series-" + i));
    const fig = figure("Budget allocation", "How the " + money(budget.total) + " request is split across cost categories");
    const W = 560, H = 72;
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Segmented bar of the project budget by category" }, fig);
    let x = 0;
    const items = lines.map((l, i) => {
      const w = (l.amount / total) * W, color = colors[i % colors.length];
      const seg = el("rect", { x, y: 8, width: 0, height: 40, fill: color, class: "seg", tabindex: 0,
        "aria-label": `${l.category}: ${money(l.amount)} (${Math.round(l.amount / total * 100)}%)` }, svg);
      const ax = x;
      requestAnimationFrame(() => requestAnimationFrame(() => { seg.style.transition = "width 0.9s ease " + (i * 60) + "ms"; seg.setAttribute("width", w); }));
      if (w > 34) el("text", { x: ax + w / 2, y: 66, "text-anchor": "middle" }, svg).textContent = Math.round(l.amount / total * 100) + "%";
      const show = ev => { const b = seg.getBoundingClientRect();
        showTip(l.category, [{ label: "Amount", color, value: money(l.amount) }, { label: "Share", color, value: Math.round(l.amount / total * 100) + "%" }],
          ev.clientX != null ? ev.clientX : b.left + b.width / 2, ev.clientY != null ? ev.clientY : b.top); };
      seg.addEventListener("mouseenter", show); seg.addEventListener("mousemove", e => moveTip(e.clientX, e.clientY));
      seg.addEventListener("mouseleave", hideTip); seg.addEventListener("focus", show); seg.addEventListener("blur", hideTip);
      x += w;
      return { label: l.category, color };
    });
    legend(fig, items, true);
    dataTable(fig, "Budget by category", ["Category", "Amount", "Share"],
      lines.map(l => [l.category, money(l.amount), Math.round(l.amount / total * 100) + "%"]));
    container.appendChild(fig);
  }

  /* ---- readiness meter ---- */
  function readinessMeter(container, readiness) {
    const pct = Math.round(readiness.ready / readiness.total * 100);
    const fig = figure("Application readiness", readiness.ready + " of " + readiness.total + " registrations and attachments in place");
    const meter = h("div", "meter", null, fig);
    meter.setAttribute("role", "meter"); meter.setAttribute("aria-valuemin", "0"); meter.setAttribute("aria-valuemax", "100");
    meter.setAttribute("aria-valuenow", String(pct)); meter.setAttribute("aria-label", "Application readiness " + pct + " percent");
    const fill = h("span", null, null, meter);
    fill.style.width = "0%";
    fill.style.background = pct >= 80 ? css("--status-good") : pct >= 40 ? css("--status-warning") : css("--status-serious");
    requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = pct + "%"; }));
    const p = h("p", "sub", null, fig);
    p.style.marginTop = "0.5rem";
    p.textContent = (pct >= 80 ? "✔ Nearly submittable. " : pct >= 40 ? "▲ Partly ready. " : "● Early stage. ") +
      "See the readiness checklist document for every missing item and where to get it.";
    container.appendChild(fig);
  }

  function niceCeil(v) {
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / p;
    const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
    return step * p;
  }

  function render(container, { fc, budget, readiness, docCount }) {
    container.innerHTML = "";
    stats(container, fc, budget, readiness, docCount);
    const dash = h("div", "dashboard", null, container);
    forecastChart(dash, fc);
    participantsChart(dash, fc);
    budgetChart(dash, budget);
    readinessMeter(dash, readiness);
  }

  return { render };
})();
