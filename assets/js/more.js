// STABLE extra sections: scroll-lit manifesto, live converter, live Jupiter routes, arbitrage simulator, launch board,
// fee anatomy, glossary, live facts marquee, section dots, button ripples. All numbers come from live data or your inputs.
(function () {
  const C = window.STABLE, L = window.LIVE, FX = window.FX;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const A = C.assets, byKey = Object.fromEntries(A.map((a) => [a.key, a]));
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DASH = '—';
  const nf = (d) => new Intl.NumberFormat('en-US', { maximumFractionDigits: d, minimumFractionDigits: d });
  const usd = (n) => { if (n == null || !isFinite(n)) return DASH; const a = Math.abs(n); return '$' + (a >= 1000 ? nf(0).format(n) : a >= 1 ? nf(2).format(n) : a >= 0.01 ? nf(3).format(n) : a > 0 ? n.toPrecision(2) : '0.00'); };
  const units = (n) => { if (n == null || !isFinite(n)) return DASH; const a = Math.abs(n); return a >= 100 ? nf(2).format(n) : a >= 1 ? nf(4).format(n) : a >= 0.0001 ? nf(6).format(n) : a > 0 ? n.toExponential(2) : '0'; };
  const big = (n) => { if (n == null || !isFinite(n)) return DASH; const a = Math.abs(n); return a >= 1e9 ? nf(2).format(n / 1e9) + 'B' : a >= 1e6 ? nf(2).format(n / 1e6) + 'M' : a >= 1e3 ? nf(1).format(n / 1e3) + 'K' : nf(0).format(n); };
  const unit = (a) => (a.key === 'gold' ? 'oz' : a.sym);
  const price = (a) => (L.prices[a.mint] ? L.prices[a.mint].usd : null);
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const count = (el, v, fmt, ms) => { if (!el) return; if (v == null || !isFinite(v)) { el.textContent = DASH; el.dataset.v = 0; return; } FX.count(el, v, fmt, ms); };

  // ---------- manifesto: words light up as they pass the middle of the screen
  function manifesto() {
    const el = $('#mf'); if (!el) return;
    const hot = { gold: 'var(--gold)', silver: 'var(--silver)', oil: 'var(--oil)', dollars: 'var(--usd)', stable: 'var(--mint)' };
    el.innerHTML = el.textContent.trim().split(/\s+/).map((w) => { const k = w.toLowerCase().replace(/[^a-z]/g, ''); return `<span class="mw"${hot[k] ? ` style="--hc:${hot[k]}"` : ''}>${w}</span>`; }).join(' ');
    const ws = $$('.mw', el);
    let queued = false, near = true;
    const paint = () => {
      queued = false; if (!near) return; const H = innerHeight;
      const ts = ws.map((w) => w.getBoundingClientRect().top);
      ws.forEach((w, i) => { const v = RM ? '1' : clamp((H * 0.78 - ts[i]) / (H * 0.3)).toFixed(3); if (w._lit !== v) { w._lit = v; w.style.setProperty('--lit', v); } });
    };
    const ask = () => { if (!queued) { queued = true; requestAnimationFrame(paint); } };
    new IntersectionObserver((es) => { near = es[0].isIntersecting; if (near) ask(); }, { rootMargin: '50% 0px' }).observe(el);
    addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); paint();
  }

  // ---------- converter
  function conv() {
    const box = $('#cvRows'); if (!box) return;
    box.innerHTML = A.map((a) => `<div class="cvrow" style="--tint:${a.tint}"><img src="${a.img}" alt=""><div><h4>${a.name}</h4><p class="mono" data-cvr="${a.key}">—</p></div><b class="mono" data-cv="${a.key}" data-odo>—</b></div>`).join('');
    const paint = () => {
      const sol = Math.max(0, Number($('#cvAmt').value) || 0); const s = L.sol;
      for (const a of A) {
        const p = price(a); const v = s && p ? sol * s / p : null;
        count($(`[data-cv="${a.key}"]`), v, (x) => units(x) + ' ' + unit(a), 700);
        const r = $(`[data-cvr="${a.key}"]`); r.textContent = s && p ? `1 ${unit(a)} = ${nf(4).format(p / s)} SOL · ${usd(p)}` : DASH;
      }
      $('#cvNote').textContent = s ? `${nf(2).format(sol)} SOL = ${usd(sol * s)} · prices from Jupiter, refreshed every 30 seconds.` : 'Prices from Jupiter, refreshed every 30 seconds.';
    };
    $('#cvAmt').addEventListener('input', paint); document.addEventListener('stable:data', paint); paint();
  }

  // ---------- live routes (real Jupiter quotes for 1 SOL)
  let routing = false;
  async function routes() {
    const box = $('#rtRows'); if (!box || routing) return; routing = true;
    box.innerHTML = A.map((a) => `<div class="rtrow" style="--tint:${a.tint}" data-rt="${a.key}"><img src="${a.img}" alt=""><div><h4>${a.name} <span class="mono">${a.sym}</span></h4><p class="hops mono">asking Jupiter…</p></div><div class="rtv"><b class="mono">—</b><span class="mono"></span></div></div>`).join('');
    await Promise.all(A.map(async (a, i) => {
      const row = $(`[data-rt="${a.key}"]`);
      try {
        await new Promise((r) => setTimeout(r, i * 180));
        const q = await L.getJSON(`https://lite-api.jup.ag/swap/v1/quote?inputMint=${L.SOL}&outputMint=${a.mint}&amount=1000000000&slippageBps=100`);
        if (!q.routePlan) throw new Error(q.error || 'no route');
        const hops = q.routePlan.map((h) => h.swapInfo.label);
        row.querySelector('.hops').innerHTML = hops.map((h, k) => `<i style="--k:${k}">${h}</i>`).join('<em>→</em>');
        count(row.querySelector('.rtv b'), Number(q.outAmount) / 10 ** a.dec, (x) => units(x) + ' ' + unit(a), 800);
        const imp = Number(q.priceImpactPct) * 100; row.querySelector('.rtv span').textContent = 'impact ' + (imp < 0.01 ? '<0.01' : nf(2).format(imp)) + '%';
        row.classList.add('ok');
      } catch (e) { row.querySelector('.hops').textContent = "Jupiter didn't answer just now"; }
    }));
    routing = false;
  }

  // ---------- arbitrage simulator (x·y = k)
  const arb = { a: 'gold' };
  const keep = (100 - C.raydiumProtocol - C.raydiumTreasury) / 100; // 0.84 stays with the locked liquidity
  function paintArb() {
    const a = byKey[arb.a]; const m = Number($('#iMove').value) / 100, D = Number($('#iDepth').value), f = C.poolFeePct / 100;
    $('#oMove').textContent = (m > 0 ? '+' : m < 0 ? '−' : '') + Math.abs(Math.round(m * 100)) + '%'; $('#oDepth').textContent = usd(D);
    [$('#iMove'), $('#iDepth')].forEach((r) => r.style.setProperty('--f', ((r.value - r.min) / (r.max - r.min) * 100) + '%'));
    $('#rbBl').textContent = a.name + ' side';
    const pA = price(a);
    const x0 = D, y0 = pA ? D / pA : D; const k = x0 * y0; const P0 = y0 / x0, P1 = P0 * (1 + m);
    const x1 = Math.sqrt(k / P1), y1 = Math.sqrt(k * P1);
    const mx = Math.max(x0, x1), my = Math.max(y0, y1);
    $('#rbA0').style.width = (x0 / mx * 100) + '%'; $('#rbA1').style.width = (x1 / mx * 100) + '%';
    $('#rbB0').style.width = (y0 / my * 100) + '%'; $('#rbB1').style.width = (y1 / my * 100) + '%';
    const pc = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + nf(1).format(Math.abs(v)) + '%';
    $('#rvA').textContent = pc((x1 / x0 - 1) * 100); $('#rvB').textContent = pc((y1 / y0 - 1) * 100);
    // the fee is paid on the way in: in the asset when bots buy $STABLE out of the pool, in $STABLE when they sell it in
    const vol = pA ? Math.abs(y1 - y0) * pA : null; const fee = vol == null ? null : vol * f;
    count($('#arbVol'), vol, usd, 500);
    $('#arbFee').textContent = fee == null ? DASH : `${usd(fee)} · paid in ${m >= 0 ? a.name.toLowerCase() : '$STABLE'}`;
    count($('#arbRay'), fee == null ? null : fee * (1 - keep), usd, 500);
    const half = fee == null ? null : fee * keep / 2; // a harvest comes out as both tokens, half the value each
    count($('#arbHold'), half, (v) => `${units(v / pA)} ${unit(a)} · ${usd(v)}`, 500);
    count($('#arbBurn'), half, (v) => `${usd(v)} of $STABLE`, 500);
  }
  function bindArb() {
    if (!$('#arb')) return;
    $$('#arbAsset button').forEach((b) => b.addEventListener('click', () => { arb.a = b.dataset.a; $$('#arbAsset button').forEach((x) => x.classList.toggle('on', x === b)); paintArb(); }));
    ['#iMove', '#iDepth'].forEach((s) => $(s).addEventListener('input', paintArb));
    document.addEventListener('stable:data', paintArb); paintArb();
  }

  // ---------- launch board
  let boardKey = '';
  const okSvg = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M7 12.5l3.2 3.2L17 9"/></svg>';
  function paintBoard() {
    const list = $('#slist'); if (!list) return;
    const P = (k) => L.pools[k], K = (k) => L.locks[k]; const locked = (k) => K(k) && K(k).pct != null && K(k).pct >= 99;
    const pricesOk = A.every((a) => price(a));
    const sup = L.support, supOk = sup.silver && sup.oil;
    const steps = [
      ['This site is live', true, 'You are reading it.'],
      ['Asset prices live from Jupiter', pricesOk, pricesOk ? A.map((a) => `${a.sym} ${usd(price(a))}`).join(' · ') : 'Waiting for Jupiter'],
      ['Silver and oil whitelisted for Raydium pools', supOk, supOk ? 'Raydium whitelist accounts for SLVon and USOon are on chain' : 'silver' in sup ? 'Not whitelisted yet' : 'Reading the whitelist accounts…'],
      ['$STABLE launched', !!(C.ca && L.prices[C.ca]), C.ca ? (L.prices[C.ca] ? 'Trading, price ' + usd(L.prices[C.ca].usd) : 'Address set, waiting for a price') : 'Not launched yet']
    ];
    for (const a of A) steps.push([`${a.name} pool created and locked`, !!(a.pool && locked(a.key)), !a.pool ? 'Not created yet' : K(a.key) ? `${nf(2).format(K(a.key).pct || 0)}% of LP in Burn & Earn${P(a.key) ? ' · TVL ' + usd(P(a.key).tvl) : ''}` : 'Reading Raydium and the chain…']);
    steps.push(['Operator wallet published', !!C.operator, C.operator ? C.operator.slice(0, 4) + '…' + C.operator.slice(-4) : 'Published at launch']);
    const led = L.ledger || [];
    const rounds = new Set(led.filter((r) => r.kind !== 'burn').map((r) => r.round + ':' + r.asset)).size;
    steps.push(['First payout round on chain', rounds > 0, rounds ? rounds + ' asset payouts so far' : 'No rounds yet']);
    const burned = led.filter((r) => r.kind === 'burn').reduce((s2, r) => s2 + r.burned / 10 ** (r.dec || 0), 0);
    steps.push(['First $STABLE burn on chain', burned > 0, burned > 0 ? big(burned) + ' $STABLE burned so far' : 'No burns yet']);
    const done = steps.filter((s) => s[1]).length;
    const html = steps.map(([t, ok, d], i) => `<li class="${ok ? 'ok' : ''}" style="--si:${i}"><span class="ic">${ok ? okSvg : '<i></i>'}</span><div><b>${t}</b><small class="mono">${d}</small></div></li>`).join('');
    if (html !== boardKey) { boardKey = html; list.innerHTML = html; } // repaint only when a line changed, so rows don't replay their entrance
    $('#sbarFill').style.width = (done / steps.length * 100) + '%'; $('#sbarTxt').textContent = `${done} of ${steps.length} done`;
  }

  // ---------- fee anatomy
  function paintFee() {
    const el = $('#feeAnat'); if (!el) return;
    const f = C.poolFeePct, rp = C.raydiumProtocol, rt = C.raydiumTreasury, kp = 100 - rp - rt; const R = 70, Cc = 2 * Math.PI * R;
    const segs = [[kp / 2, 'var(--mint)'], [kp / 2, 'var(--gold)'], [rp, 'var(--cream2)'], [rt, 'rgba(246,238,220,.35)']];
    let off = 0; const arcs = segs.map(([v, c]) => { const len = Cc * v / 100; const h = `<circle class="dseg" cx="90" cy="90" r="${R}" style="--len:${len.toFixed(1)};--c:${Cc.toFixed(1)};--off:${(-off).toFixed(1)};stroke:${c}"/>`; off += len; return h; }).join('');
    const swap = 1000, fee = swap * f / 100, ray = fee * (rp + rt) / 100, half = fee * kp / 100 / 2;
    el.innerHTML = `<div class="donut"><svg viewBox="0 0 180 180"><circle class="d0" cx="90" cy="90" r="${R}"/>${arcs}</svg><div class="dc"><b class="mono">${nf(2).format(f)}%</b><span>per swap</span></div></div>
      <div class="fa-copy"><h3>Where one fee goes</h3><ul>
        <li><i style="background:var(--mint)"></i><b>${nf(0).format(kp / 2)}%</b> to $STABLE holders, in the asset</li>
        <li><i style="background:var(--gold)"></i><b>${nf(0).format(kp / 2)}%</b> burned, as $STABLE</li>
        <li><i style="background:var(--cream2)"></i><b>${rp}%</b> to Raydium, protocol</li>
        <li><i style="background:rgba(246,238,220,.35)"></i><b>${rt}%</b> to Raydium, treasury</li></ul>
      <p>A ${usd(swap)} swap pays a ${usd(fee)} fee. Raydium takes ${usd(ray)}. The other ${usd(fee - ray)} stays with the locked liquidity, and a harvest takes it out half and half: ${usd(half)} of $STABLE is burned, and ${usd(half)} reaches holders as</p>
      <div class="fa-assets">${A.map((a) => { const p = price(a); return `<span style="--tint:${a.tint}"><img src="${a.img}" alt="">${p ? units(half / p) : DASH} ${unit(a)}</span>`; }).join('')}</div></div>`;
  }

  // ---------- glossary
  const WORDS = [
    ['CPMM', "Raydium's standard constant-product pool, x · y = k. Every swap pays the fee tier into it."],
    ['Fee tier', 'What each swap pays the pool: 1% here. Raydium keeps 16% of it, the locked liquidity keeps 84%.'],
    ['Burn & Earn', "Raydium's liquidity locker. LP tokens go in and never come out. The fees they earn still can."],
    ['Fee Key', 'The NFT Burn & Earn gives for a locked position. Whoever holds it can harvest that position’s fees.'],
    ['Harvest', 'Taking a locked position’s fees out. They come as both tokens of the pool: the asset and $STABLE.'],
    ['Burn', 'Destroying tokens on chain. Supply goes down for good. Every round burns the $STABLE side of its harvest.'],
    ['Whitelist account', "Raydium's on-chain approval for a Token-2022 mint with special extensions. SLVon and USOon have one."],
    ['Token-2022', "Solana's newer token program with extensions. Ondo's silver and oil tokens use it."],
    ['Snapshot', 'A read of every $STABLE token account at one moment. Each round is split by it.'],
    ['Round', 'One payout of one asset to every eligible wallet, seven wallets per transaction.'],
    ['Tag address', 'An address every payout and burn sends 0 SOL to, so the ledger can find them all.'],
    ['Arbitrage', 'Trading two prices back into line. It is what keeps the asset pools trading.']
  ];
  function gloss() {
    const g = $('#gloss'); if (!g) return;
    g.innerHTML = WORDS.map(([t, d], i) => `<button class="gl" style="--si:${i}" aria-label="${t}: ${d}"><span class="gl-in"><span class="gl-f"><em class="mono">${String(i + 1).padStart(2, '0')}</em><b>${t}</b></span><span class="gl-b">${d}</span></span></button>`).join('');
    g.addEventListener('click', (e) => { const b = e.target.closest('.gl'); if (b) b.classList.toggle('flip'); });
  }

  // ---------- live facts marquee
  let fmKey = '';
  function paintFacts() {
    const el = $('#fm'); if (!el) return;
    const items = [];
    const usdBig = (v) => (v == null || !isFinite(v) ? DASH : '$' + big(v));
    for (const a of A) {
      const m = L.mints[a.mint], t = L.tokens[a.mint], p = price(a), dp = L.depth[a.key];
      const sup = m ? Number(m.info.supply) / 10 ** m.info.decimals : null;
      if (sup != null) items.push(a.key === 'gold' ? `<b>${big(sup)} oz</b> of gold on Solana` : `<b>${big(sup)} ${a.sym}</b> on Solana`);
      if (sup != null && p) items.push(`${a.sym} on Solana is worth <b>${usdBig(sup * p)}</b>`);
      if (t && t.holderCount) items.push(`<b>${nf(0).format(t.holderCount)}</b> wallets hold ${a.sym}`);
      if (p) items.push(`${a.name} <b>${usd(p)}</b>`);
      if (dp) items.push(dp.count ? `${a.sym} sits in <b>${nf(0).format(dp.count)}${dp.more ? '+' : ''}</b> Raydium pool${dp.count === 1 ? '' : 's'}` : `No Raydium pool holds ${a.sym} yet`);
      if (a.program === 't22' && L.support[a.key]) items.push(`${a.sym} is <b>whitelisted</b> on Raydium, on chain`);
    }
    if (!items.length) items.push('Reading live asset facts from Solana and Jupiter');
    const html = items.map((x) => `<span>${x}</span><i></i>`).join('');
    if (html === fmKey) return; fmKey = html;
    el.innerHTML = html + html;
  }

  // ---------- section dots
  function dots() {
    const nav = $('#dots'); if (!nav) return;
    const S = [['top', 'Top'], ['manifesto', 'Why'], ['trenches', 'Trenches'], ['race', 'Race'], ['pools', 'Pools'], ['ride', 'How'], ['arb', 'Engine'], ['payday', 'Payday'], ['live', 'Live'], ['wallet', 'Wallet'], ['ledger', 'Ledger'], ['status', 'Board'], ['papers', 'Papers'], ['lock', 'Lock'], ['rules', 'Rules'], ['risks', 'Risks'], ['words', 'Words'], ['faq', 'FAQ']].filter(([id]) => document.getElementById(id));
    nav.innerHTML = S.map(([id, t]) => `<a href="#${id}" data-id="${id}"><span>${t}</span></a>`).join('');
    const els = S.map(([id]) => document.getElementById(id)), links = $$('a', nav); let queued = false, last = '';
    const paint = () => {
      queued = false; let cur = S[0][0]; const H = innerHeight * 0.5, tops = els.map((el) => el.getBoundingClientRect().top);
      tops.forEach((t, i) => { if (t < H) cur = S[i][0]; });
      if (cur !== last) { last = cur; links.forEach((a) => a.classList.toggle('on', a.dataset.id === cur)); }
      nav.classList.toggle('show', scrollY > innerHeight * 0.5);
    };
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(paint); } }, { passive: true }); paint();
  }

  // ---------- ripples on every button
  function ripples() {
    document.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('.btn,.seg button,.per button,.lfilter button,.gl'); if (!b || RM) return;
      const r = b.getBoundingClientRect(); const s = document.createElement('span'); s.className = 'rip';
      const d = Math.max(r.width, r.height) * 2.2; s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
      b.appendChild(s); setTimeout(() => s.remove(), 700);
    });
  }

  function onData() { paintBoard(); paintFee(); paintFacts(); }
  document.addEventListener('DOMContentLoaded', () => {
    manifesto(); conv(); bindArb(); gloss(); dots(); ripples(); onData();
    document.addEventListener('stable:data', onData);
    const live = $('#live');
    if (live) new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); routes(); } }, { rootMargin: '300px 0px' }).observe(live);
    const go = $('#rtGo'); if (go) go.addEventListener('click', routes);
    setInterval(onData, 20000);
  });
})();
