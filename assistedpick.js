/* Assisted Pick (phone): compact view for TCGTracking's Mobile Pick page (the QR-code page).
   Runs from a bookmark. Shows the next bin, a MULTI list of the cards still to pick in this bin
   (with slots and pictures), a Pick all button, fixes the Summary button and allows pinch-zoom.
   Nothing is saved to GitHub. */
(function () {
  "use strict";
  if (window.__tap) { window.__tap.show(); return; }
  if (!/\/pick\/pick\.php/.test(location.pathname)) {
    alert("Open a Mobile Pick link (scan the QR code from Assisted Pick), then tap Assisted Pick.");
    return;
  }
  if (document.getElementById("tcgtnl-css")) {
    alert("Assisted Pick is already running here (probably from Tampermonkey). Turn the Tampermonkey script off to use the bookmark.");
    return;
  }

  const TOKEN = new URLSearchParams(location.search).get("t");
  let pickData = null;   // same response the page loaded
  let items = null;      // flattened + sorted pick list (same order as the page)
  let slotInfo = null;   // { orderSlotMap, memberToPrimary }
  let progress = { picked: new Set(), skipped: new Set() };
  let pickingAll = false;

  // ---------------------------------------------------------------- data
  // Grab the pick-data response the page asks for.
  const origFetch = window.fetch;
  window.fetch = function (input) {
    const url = typeof input === "string" ? input : (input && input.url) || "";
    const p = origFetch.apply(this, arguments);
    if (/pick-data\.php/.test(url)) {
      p.then((r) => r.clone().json())
        .then((d) => { if (d && d.success) { pickData = d; items = null; slotInfo = null; schedule(); } })
        .catch(() => {});
    }
    if (/pick-progress\.php/.test(url)) {
      // page saved/loaded progress -> refresh our copy shortly after
      p.then(() => setTimeout(loadProgress, 300)).catch(() => {});
    }
    return p;
  };

  async function loadPickDataSelf() {
    if (!TOKEN) return;
    try {
      const r = await origFetch("ajax/pick-data.php", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: TOKEN })
      });
      const d = await r.json();
      if (d && d.success) { pickData = d; items = null; slotInfo = null; schedule(); }
    } catch (e) {}
  }

  let progT = null;
  function loadProgress() {
    clearTimeout(progT);
    progT = setTimeout(async () => {
      if (!TOKEN) return;
      try {
        const r = await origFetch("ajax/pick-progress.php?t=" + encodeURIComponent(TOKEN));
        const d = await r.json();
        if (d && d.success && d.progress) {
          const pr = typeof d.progress === "string" ? JSON.parse(d.progress) : d.progress;
          progress = { picked: new Set((pr.picked || []).map(Number)), skipped: new Set((pr.skipped || []).map(Number)) };
          schedule();
        }
      } catch (e) {}
    }, 150);
  }

  function getItems() {
    if (items) return items;
    const C = window.AssistedPickCore;
    if (!pickData || !C || !C.rebuildPickItemsFromResponse) return null;
    try {
      const res = C.rebuildPickItemsFromResponse(pickData, pickData.sort_order, pickData.inventory_enabled);
      items = Array.isArray(res) ? res : res.pickItems;
    } catch (e) { items = null; }
    return items;
  }

  // Order -> slot numbers, using the page's own helper.
  function getSlotInfo(list) {
    if (slotInfo) return slotInfo;
    const C = window.AssistedPickCore;
    try {
      const inl = [...document.scripts].map((s) => (s.src ? "" : s.textContent)).join("\n");
      const ids = JSON.parse((inl.match(/\borderIds\s*=\s*(\[[\d,\s]*\])/) || [])[1] || "null");
      let mtp = {};
      try { mtp = JSON.parse((inl.match(/shipmentGroupMemberToPrimary\s*=\s*(\{[^;]*?\}|\[[^;]*?\])\s*;/) || [])[1] || "{}"); } catch (e) {}
      const res = C.refreshSessionMaps(list, ids, mtp);
      slotInfo = { orderSlotMap: (res && res.orderSlotMap) || {}, memberToPrimary: Array.isArray(mtp) ? {} : mtp };
    } catch (e) { slotInfo = { orderSlotMap: {}, memberToPrimary: {} }; }
    return slotInfo;
  }

  // [{slot, qty}] for one pick item
  function slotsFor(item, list) {
    const { orderSlotMap, memberToPrimary } = getSlotInfo(list);
    const bySlot = new Map();
    for (const o of item.orders || []) {
      const id = String(memberToPrimary[o.order_id] || o.order_id);
      const slot = orderSlotMap[id];
      if (slot == null) continue;
      bySlot.set(slot, (bySlot.get(slot) || 0) + (Number(o.qty) || 1));
    }
    return [...bySlot.entries()].map(([slot, qty]) => ({ slot, qty })).sort((a, b) => a.slot - b.slot);
  }

  const slotColor = (n) => (window.SplitPickUtil && SplitPickUtil.pileColor ? SplitPickUtil.pileColor(n) : "#6c757d");
  const slotLabel = (n) => (window.SplitPickUtil && SplitPickUtil.pileLabel ? SplitPickUtil.pileLabel(n) : String(n));
  const imgUrl = (it) => {
    const C = window.AssistedPickCore;
    try { if (C && C.pickImageUrl) return C.pickImageUrl(it); } catch (e) {}
    return it.image_url || "";
  };

  const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
  const locOf = (it) => (it && (it.primary_location || it.location || "")) || "";

  function currentIndex(list) {
    const C = window.AssistedPickCore;
    const prog = txt(document.getElementById("pickProgress"));
    if (prog && C && C.formatPickProgressLabel) {
      for (let i = 0; i < list.length; i++) {
        try { if (C.formatPickProgressLabel(i, list).replace(/\s+/g, " ").trim() === prog) return i; } catch (e) { break; }
      }
    }
    const name = txt(document.getElementById("cardName"));
    const loc = txt(document.querySelector("#locationCardBody .loc-name"));
    const i = list.findIndex((it) => it.name === name && (!loc || locOf(it) === loc));
    return i >= 0 ? i : list.findIndex((it) => it.name === name);
  }

  // ---------------------------------------------------------------- styles
  function ensureCss() {
    if (document.getElementById("tcgtnl-css")) return;
    const s = document.createElement("style");
    s.id = "tcgtnl-css";
    s.textContent = `
      #tcgtnl-tag { display: none !important; }

      /* next-bin dot, right of the location */
      #tcgtnl-nx { display: inline-flex; align-items: center; gap: 5px; margin-left: 10px;
        font: 700 15px/1 system-ui, sans-serif; vertical-align: middle; opacity: .9; }
      #tcgtnl-nx .dot { width: 12px; height: 12px; border-radius: 50%; flex: none; }
      .tcgtnl-g { background: #22c55e; } .tcgtnl-r { background: #ef4444; } .tcgtnl-x { background: #9ca3af; }

      /* MULTI block */
      #tcgtnl-line { margin-top: 5px; font: 13px/1.25 system-ui, sans-serif; }
      #tcgtnl-line .mrow { display: flex; gap: 6px; align-items: center; font-weight: 600; }
      #tcgtnl-line .multi { background: #7c3aed; color: #fff; border-radius: 4px; padding: 2px 6px;
        font-weight: 800; font-size: 11.5px; letter-spacing: .3px; }
      #tcgtnl-line ul { list-style: none; margin: 4px 0 0; padding: 0; display: flex; flex-direction: column; gap: 3px; }
      #tcgtnl-line li { display: flex; align-items: center; gap: 6px; white-space: nowrap; padding: 3px 4px;
        border-radius: 6px; font-size: 12.5px; cursor: pointer; }
      #tcgtnl-line li:active { background: rgba(128,128,128,.25); }
      #tcgtnl-line li.cur { background: rgba(34,197,94,.15); outline: 1px solid rgba(34,197,94,.5); }
      #tcgtnl-line li .q { flex: none; font-weight: 700; }
      #tcgtnl-line li .q.m { color: #f87171; }
      #tcgtnl-line li .nm { flex: 1; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
      #tcgtnl-line li.wrap { flex-wrap: wrap; }
      #tcgtnl-line li.wrap .sc { flex-basis: 100%; padding-left: 26px; gap: 8px; margin-top: 3px; flex-wrap: wrap; }
      .tcgtnl-sc { display: flex; gap: 4px; flex: none; }
      .tcgtnl-sc b { position: relative; border-radius: 50%; min-width: 21px; height: 21px; padding: 0 3px;
        display: grid; place-items: center; color: #fff; font: 800 11px/1 system-ui, sans-serif; }
      .tcgtnl-sc b i { position: absolute; top: -5px; left: -5px; background: #111; color: #fff; font-style: normal;
        font-size: 9px; border-radius: 6px; padding: 0 3px; line-height: 12px; }
      #tcgtnl-pickall { margin-top: 6px; width: 100%; border: 0; border-radius: 7px; padding: 7px 0;
        background: #7c3aed; color: #fff; font: 800 14px/1.2 system-ui, sans-serif; }
      #tcgtnl-pickall.arm { background: #dc2626; }
      #tcgtnl-pickall:disabled { opacity: .7; }

      /* picture pop-up */
      #tcgtnl-pop { position: fixed; inset: 0; z-index: 2147483000; background: rgba(0,0,0,.82);
        display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 16px; }
      #tcgtnl-pop img { max-width: 92vw; max-height: 70vh; border-radius: 10px; background: #222; }
      #tcgtnl-pop .t { color: #fff; font: 700 15px/1.3 system-ui, sans-serif; text-align: center; max-width: 92vw; }
      #tcgtnl-pop .s { color: #ddd; font: 13px/1.3 system-ui, sans-serif; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; justify-content: center; }
      #tcgtnl-pop .x { color: #aaa; font: 12px system-ui, sans-serif; }

      /* compact on/off button in the top bar */
      #tcgcm-toggle { min-width: 34px; }

      /* ---------------- compact phone layout ---------------- */
      body.tcgcm #btnPick { display: none !important; }          /* swipe the picture to pick */
      body.tcgcm #pickerContent { font-size: 14px; }
      body.tcgcm #actionButtons { margin-bottom: 6px !important; }
      body.tcgcm #actionButtons .nav-btn { padding: 5px 4px; font-size: 14px; }
      body.tcgcm #pickerContent > .mb-2 { margin-bottom: 6px !important; }
      body.tcgcm #sectionHeader .ap-loc-row { font-size: 12px; }
      body.tcgcm #statusBanner { padding: 4px 8px !important; font-size: 13px; }

      body.tcgcm #pickerContent .row.g-2 {
        display: grid; margin: 0; gap: 5px 10px; align-items: start;
        grid-template-columns: clamp(108px, 33vw, 150px) minmax(0, 1fr);
        grid-template-rows: auto auto auto auto 1fr;
        grid-template-areas: "img loc" "img name" "img sets" "img chips" "img order" "note note" "slot slot";
        padding: 8px; border: 2px solid #198754; border-radius: 10px; background: var(--bs-body-bg);
      }
      body.tcgcm #pickerContent .row.g-2 > div,
      body.tcgcm #pickerContent .pick-image-card,
      body.tcgcm #pickerContent .pick-image-card > .card-body,
      body.tcgcm #pickerContent .col-7 > .card,
      body.tcgcm #pickerContent .col-7 > .card > .card-body { display: contents !important; }
      body.tcgcm #pickerContent .row.g-2 .card-body > * { min-width: 0; }
      body.tcgcm #pickerContent .col-7 > .card > .card-header { display: none; }

      body.tcgcm #pickImageFrame { grid-area: img; width: 100%; aspect-ratio: 63 / 88; min-height: 0; align-self: start; }
      body.tcgcm #cardImage { width: 100%; height: 100%; object-fit: contain; }
      body.tcgcm #pickCustomNote { grid-area: note; }
      body.tcgcm #slotGuide { grid-area: slot; margin-top: 2px !important; }
      body.tcgcm #slotGuide .pick-placement-guide { display: flex; flex-wrap: wrap; gap: 4px; }
      body.tcgcm #slotGuide .pick-placement-line { padding: 3px 8px; font-size: 13px; margin: 0; }
      body.tcgcm.tcg-multi #slotGuide { display: none !important; }   /* slots are in the MULTI list */
      body.tcgcm #locationSplitHint { display: none !important; }

      body.tcgcm #pickerContent #locationCardBody { grid-area: loc; padding: 0 !important; display: block !important; }
      body.tcgcm #locationCardBody .loc-name { font-size: 22px; font-weight: 800; }
      body.tcgcm #locationCardBody .loc-qty { display: none; }       /* qty shown once, in the chips */

      body.tcgcm .card-body > .d-flex:has(#cardName) { grid-area: name; }
      body.tcgcm #cardName { font-size: 14.5px; line-height: 1.2; }
      body.tcgcm .card-body > .d-flex:has(#badgeSet) { grid-area: sets; font-size: 11px; }
      body.tcgcm #originalRow { display: none !important; }      /* repeats name + condition */

      body.tcgcm .d-flex:has(> #qtyWrap) { grid-area: chips; flex-wrap: wrap; gap: 4px !important; }
      body.tcgcm #qtyWrap > .text-muted, body.tcgcm #conditionBlock > .text-muted,
      body.tcgcm #finishBlock > .text-muted, body.tcgcm #langBlock > .text-muted { display: none; }
      body.tcgcm #qtyBadge { font-size: 15px !important; }
      body.tcgcm #badgeCondition, body.tcgcm #badgeFinish, body.tcgcm #badgeLang { font-size: 12px; padding: 3px 6px !important; }

      body.tcgcm #pickerContent .col-7 > .card > .card-body:has(#cardBuyer) {
        display: block !important; grid-area: order; padding: 4px 0 0 !important; font-size: 12px; opacity: .85;
        border-top: 1px dashed rgba(128,128,128,.35);
      }
      body.tcgcm #cardOrderNum { font-size: 11px; }

      @media (max-width: 380px) {
        body.tcgcm #pickerContent { font-size: 13px; }
        body.tcgcm #locationCardBody .loc-name { font-size: 20px; }
      }`;
    document.head.appendChild(s);
  }

  // ---------------------------------------------------------------- compact toggle + zoom
  const CM_KEY = "tcgcm-mode"; // "on" | "off" | unset = auto (on for phones)
  function compactWanted() {
    let m = null; try { m = localStorage.getItem(CM_KEY); } catch (e) {}
    if (m === "on") return true;
    if (m === "off") return false;
    return window.innerWidth <= 700;
  }
  function applyCompact() { document.body.classList.toggle("tcgcm", compactWanted()); }
  function addToggle() {
    if (document.getElementById("tcgcm-toggle")) return;
    const theme = document.getElementById("themeIcon");
    const host = theme && theme.closest("button");
    if (!host) return;
    const b = document.createElement("button");
    b.id = "tcgcm-toggle"; b.type = "button"; b.className = host.className;
    b.title = "Compact view on/off"; b.textContent = "▣";
    b.addEventListener("click", () => {
      const on = !document.body.classList.contains("tcgcm");
      try { localStorage.setItem(CM_KEY, on ? "on" : "off"); } catch (e) {}
      applyCompact();
    });
    host.insertAdjacentElement("beforebegin", b);
  }
  function allowZoom() {
    const m = document.querySelector('meta[name="viewport"]');
    if (m && /user-scalable=no|maximum-scale=1/.test(m.content)) m.content = "width=device-width, initial-scale=1";
  }

  // ---------------------------------------------------------------- UI helpers
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  function slotCircles(slots, showCounts) {
    const sc = mk("span", "sc tcgtnl-sc");
    for (const { slot, qty } of slots) {
      const b = mk("b", "", slotLabel(slot));
      b.style.background = slotColor(slot);
      if (showCounts) b.prepend(mk("i", "", String(qty)));
      sc.append(b);
    }
    return sc;
  }

  function showPicture(it, list) {
    document.getElementById("tcgtnl-pop")?.remove();
    const pop = mk("div"); pop.id = "tcgtnl-pop";
    const img = mk("img"); img.alt = it.name || ""; img.src = imgUrl(it);
    const slots = slotsFor(it, list);
    const s = mk("div", "s");
    const q = it.quantity || 1;
    s.append(mk("span", "", `${q}× · ${[it.condition, it.is_foil ? "Foil" : "", it.language].filter(Boolean).join(" · ")}`));
    if (slots.length) s.append(slotCircles(slots, slots.length > 1));
    pop.append(img, mk("div", "t", `${it.name || ""}${it.set_name ? " — " + it.set_name : ""}`), s, mk("div", "x", "Tap anywhere to close"));
    pop.addEventListener("click", () => pop.remove());
    document.body.append(pop);
  }

  // ---------------------------------------------------------------- Pick all
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function waitForChange(prevProg, prevBtn, ms) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      await sleep(120);
      if (txt(document.getElementById("pickProgress")) !== prevProg || txt(document.getElementById("btnPickText")) !== prevBtn) return true;
    }
    return false;
  }

  async function pickAll(targets, btnEl) {
    if (pickingAll) return;
    pickingAll = true;
    btnEl.disabled = true;
    const total = targets.size;
    let done = 0;
    let stopReason = "";
    try {
      const list = getItems();
      for (let guard = 0; guard < total + 2; guard++) {
        const idx = currentIndex(list);
        if (!targets.has(idx)) break;                                   // moved past this bin's cards
        const btn = document.getElementById("btnPick");
        const label = txt(document.getElementById("btnPickText"));
        if (!btn || !/^Pick\b/i.test(label) || /^Picked/i.test(label)) { stopReason = "card already picked"; break; }
        if (txt(document.getElementById("cardName")) !== list[idx].name) { stopReason = "screen didn't match"; break; }
        const prevProg = txt(document.getElementById("pickProgress"));
        btnEl.textContent = `Picking ${done + 1} of ${total}…`;
        btn.click();
        targets.delete(idx);
        if (!(await waitForChange(prevProg, label, 4000))) { stopReason = "page didn't respond"; break; }
        done++;
        await sleep(350); // let the page save before the next pick
        if (document.querySelector(".modal.show")) { stopReason = "a pop-up opened"; break; }
      }
    } finally {
      pickingAll = false;
      loadProgress();
      flash(stopReason ? `Picked ${done}. Stopped: ${stopReason}.` : `Picked ${done} card${done === 1 ? "" : "s"}.`);
      schedule();
    }
  }

  function flash(msg) {
    const f = mk("div", "", msg);
    Object.assign(f.style, { position: "fixed", left: "50%", bottom: "18px", transform: "translateX(-50%)", zIndex: 2147483000,
      background: "#111827", color: "#fff", padding: "8px 14px", borderRadius: "8px", font: "600 14px system-ui, sans-serif",
      boxShadow: "0 6px 20px rgba(0,0,0,.4)" });
    document.body.append(f);
    setTimeout(() => f.remove(), 3500);
  }

  // ---------------------------------------------------------------- render
  function update() {
    if (pickingAll) return; // don't redraw mid-run
    const list = getItems();
    const locBody = document.getElementById("locationCardBody");
    if (!list || !list.length || !locBody) return;
    ensureCss();

    const i = currentIndex(list);
    if (i < 0) return;
    const cur = list[i];
    const here = locOf(cur);
    const isPicked = (k) => progress.picked.has(k);

    // cards still to pick in this bin (current first, then the ones right after it)
    const group = [];
    if (!isPicked(i)) group.push(i);
    let j = i + 1;
    while (j < list.length && locOf(list[j]) === here) { if (!isPicked(j)) group.push(j); j++; }
    const ahead = group.filter((k) => k !== i);
    while (j < list.length && isPicked(j)) j++;
    const nextBin = list[j];

    // 1) dot right of the location
    const row = locBody.querySelector(".loc-row") || locBody;
    let nx = document.getElementById("tcgtnl-nx");
    if (!nx) { nx = mk("span"); nx.id = "tcgtnl-nx"; }
    const nameEl = row.querySelector(".loc-name");
    if (nameEl) { if (nx.previousElementSibling !== nameEl) nameEl.insertAdjacentElement("afterend", nx); }
    else if (!nx.isConnected) row.append(nx);
    nx.textContent = "";
    if (ahead.length) nx.append(mk("span", "dot tcgtnl-g"));
    else if (nextBin) nx.append(mk("span", "dot tcgtnl-r"), mk("span", "", locOf(nextBin) || "?"));
    else nx.append(mk("span", "dot tcgtnl-x"));
    nx.title = ahead.length ? "Next card is in this same bin" : nextBin ? "Next bin" : "Last card";

    // 2) MULTI list
    let line = document.getElementById("tcgtnl-line");
    if (!line) { line = mk("div"); line.id = "tcgtnl-line"; }
    if (line.parentElement !== locBody || locBody.lastElementChild !== line) locBody.appendChild(line);
    line.textContent = "";

    const multi = group.length >= 2;
    document.body.classList.toggle("tcg-multi", multi);
    if (!multi) return;

    const totalQty = group.reduce((n, k) => n + (list[k].quantity || 1), 0);
    const head = mk("div", "mrow");
    head.append(mk("span", "multi", "MULTI"), mk("span", "", `${group.length} Cards (${totalQty} qty)`));
    const ul = mk("ul");
    for (const k of group) {
      const it = list[k];
      const q = it.quantity || 1;
      const slots = slotsFor(it, list);
      const li = mk("li", (k === i ? "cur" : "") + (slots.length >= 3 ? " wrap" : ""));
      li.append(mk("span", "q" + (q > 1 ? " m" : ""), q + "×"), mk("span", "nm", it.name || "?"));
      if (slots.length) li.append(slotCircles(slots, slots.length > 1));
      li.addEventListener("click", (e) => { e.stopPropagation(); showPicture(it, list); });
      ul.append(li);
    }
    line.append(head, ul);

    if (group[0] === i) { // only when the card on screen is the first one to pick
      const b = mk("button", "", `✓ Pick all ${group.length}`);
      b.id = "tcgtnl-pickall"; b.type = "button";
      let armT = null;
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!b.classList.contains("arm")) {
          b.classList.add("arm");
          b.textContent = `Tap again to pick all ${group.length} from ${here}`;
          armT = setTimeout(() => { b.classList.remove("arm"); b.textContent = `✓ Pick all ${group.length}`; }, 3500);
          return;
        }
        clearTimeout(armT);
        b.classList.remove("arm");
        pickAll(new Set(group), b);
      });
      line.append(b);
    }
  }

  // ---------------------------------------------------------------- Summary button fix
  // The mobile page opens its summary with Bootstrap but never loads Bootstrap's JS.
  function installModalShim() {
    if (window.bootstrap && window.bootstrap.Modal) return;
    const instances = new WeakMap();
    let backdrop = null;
    class Modal {
      constructor(el) { this._el = typeof el === "string" ? document.querySelector(el) : el; instances.set(this._el, this); }
      static getInstance(el) { return instances.get(typeof el === "string" ? document.querySelector(el) : el) || null; }
      static getOrCreateInstance(el) { return Modal.getInstance(el) || new Modal(el); }
      show() {
        const el = this._el; if (!el) return;
        if (!backdrop) {
          backdrop = document.createElement("div");
          backdrop.className = "modal-backdrop fade show";
          backdrop.addEventListener("click", () => this.hide());
          document.body.appendChild(backdrop);
        }
        el.style.display = "block"; el.classList.add("show");
        el.removeAttribute("aria-hidden"); el.setAttribute("aria-modal", "true");
        document.body.classList.add("modal-open");
        el.dispatchEvent(new Event("shown.bs.modal"));
      }
      hide() {
        const el = this._el; if (!el) return;
        el.classList.remove("show"); el.style.display = "none"; el.setAttribute("aria-hidden", "true");
        if (backdrop) { backdrop.remove(); backdrop = null; }
        document.body.classList.remove("modal-open");
        el.dispatchEvent(new Event("hidden.bs.modal"));
      }
      toggle() { this._el && this._el.classList.contains("show") ? this.hide() : this.show(); }
      dispose() { instances.delete(this._el); }
    }
    window.bootstrap = Object.assign(window.bootstrap || {}, { Modal });
    document.addEventListener("click", (e) => {
      const dismiss = e.target.closest('[data-bs-dismiss="modal"]');
      const modal = dismiss ? dismiss.closest(".modal") : (e.target.classList && e.target.classList.contains("modal") ? e.target : null);
      if (modal && modal.classList.contains("show")) Modal.getOrCreateInstance(modal).hide();
    });
  }

  // ---------------------------------------------------------------- start
  let t = null;
  let lastProg = "";
  function schedule() {
    clearTimeout(t);
    t = setTimeout(() => {
      addToggle();
      const p = txt(document.getElementById("pickProgress"));
      if (p !== lastProg) { lastProg = p; loadProgress(); }
      update();
    }, 120);
  }
  const OUR_IDS = "#tcgtnl-line, #tcgtnl-nx, #tcgtnl-pop, #tcgcm-toggle";
  const ours = (n) => !!n && n.nodeType === 1 && !!n.closest && !!n.closest(OUR_IDS);
  function start() {
    installModalShim();
    allowZoom();
    ensureCss();
    applyCompact();
    window.addEventListener("resize", applyCompact);
    new MutationObserver((muts) => {
      const onlyOurs = muts.every((m) => {
        const tgt = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        if (ours(tgt)) return true;
        const nodes = [...m.addedNodes, ...m.removedNodes];
        return nodes.length > 0 && nodes.every((n) => n.nodeType === 1 && /^(tcgtnl-|tcgcm-)/.test(n.id || ""));
      });
      if (!onlyOurs) schedule();
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
    if (!pickData) loadPickDataSelf();   // page already loaded its data before the bookmark ran
    loadProgress();
    schedule();
    flash("Assisted Pick is on");
  }
  window.__tap = { show() { schedule(); flash("Assisted Pick is already on"); } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
