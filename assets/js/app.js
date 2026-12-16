// STABLE page: renders every section from config.js + live data. Dashes mean "no number exists yet".
(function () {
  const C = window.STABLE, L = window.LIVE, FX = window.FX;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const A = C.assets, byKey = Object.fromEntries(A.map((a) => [a.key, a]));
  const DASH = '—';
  const keepPct = 100 - C.raydiumProtocol - C.raydiumTreasury; // what stays with the locked liquidity: 84%

  // ---------- formatting
  const nf = (d) => new Intl.NumberFormat('en-US', { maximumFractionDigits: d, minimumFractionDigits: d });
  const usd = (n) => { if (n == null || !isFinite(n)) return DASH; const a = Math.abs(n); return '$' + (a >= 1000 ? nf(0).format(n) : a >= 1 ? nf(2).format(n) : a >= 0.01 ? nf(3).format(n) : a > 0 ? n.toPrecision(2) : '0.00'); };
  const pct = (n, d = 2) => (n == null || !isFinite(n) ? DASH : (n > 0 ? '+' : n < 0 ? '−' : '') + nf(d).format(Math.abs(n)) + '%');
  const cls = (n) => (n > 0 ? 'up' : n < 0 ? 'dn' : '');
  const num = (n, d = 2) => (n == null || !isFinite(n) ? DASH : nf(d).format(n));
  const units = (n) => { if (n == null || !isFinite(n)) return DASH; const a = Math.abs(n); return a >= 100 ? nf(2).format(n) : a >= 1 ? nf(4).format(n) : a >= 0.0001 ? nf(6).format(n) : a > 0 ? n.toExponential(2) : '0'; };
  const short = (s) => (s ? s.slice(0, 4) + '…' + s.slice(-4) : DASH);
  const big = (n) => { if (n == null || !isFinite(n)) return DASH; const a = Math.abs(n); return a >= 1e9 ? nf(2).format(n / 1e9) + 'B' : a >= 1e6 ? nf(2).format(n / 1e6) + 'M' : a >= 1e3 ? nf(1).format(n / 1e3) + 'K' : nf(0).format(n); };
  const solscan = (x, t = 'account') => `https://solscan.io/${t}/${x}`;
  const price = (a) => (L.prices[a.mint] ? L.prices[a.mint].usd : null);
  const chg = (a) => (L.prices[a.mint] ? L.prices[a.mint].chg : null);
  const ago = (t) => { const s = Math.max(1, Math.round(Date.now() / 1000 - t)); return s < 60 ? s + 's ago' : s < 3600 ? Math.round(s / 60) + 'm ago' : s < 86400 ? Math.round(s / 3600) + 'h ago' : Math.round(s / 86400) + 'd ago'; };
  function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 1800); }
  async function copy(t) { try { await navigator.clipboard.writeText(t); toast('Copied'); } catch (e) { toast('Copy failed'); } }

  // ---------- launch links (only when set)
  function launchBits() {
    const buy = C.ca ? 'https://raydium.io/swap/?inputMint=sol&outputMint=' + C.ca : null, chart = C.ca ? 'https://dexscreener.com/solana/' + C.ca : null;
    if (buy) { $('#navBuy').href = buy; $('#navBuy').hidden = false; }
    if (C.x) { $('#navX').href = C.x; $('#navX').hidden = false; }
    const pill = C.ca
      ? `<div class="ca-pill"><span>CA ${short(C.ca)}</span><button type="button" data-copy="${C.ca}">Copy</button><a href="${buy}" target="_blank" rel="noopener">Buy</a><a href="${chart}" target="_blank" rel="noopener">Chart</a></div>`
      : '';
    $('#caBox').innerHTML = pill; $('#caBox2').innerHTML = pill;
    if (C.ca) $('#endCta').innerHTML = `<a class="btn" href="${buy}" target="_blank" rel="noopener">Buy $STABLE</a><a class="btn ghost" href="${chart}" target="_blank" rel="noopener">Chart</a>` + (C.x ? `<a class="btn ghost" href="${C.x}" target="_blank" rel="noopener">X</a>` : '');
    document.addEventListener('click', (e) => { const b = e.target.closest('[data-copy]'); if (b) copy(b.dataset.copy); });
  }

  // ---------- stalls (one per asset)
  const lockSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path class="sh" d="M7 11V8a5 5 0 0 1 10 0v3"/><rect x="4" y="11" width="16" height="10" rx="2.5" fill="rgba(150,235,190,.15)"/></svg>';
  function renderStalls() {
    const outro = $('#track .stall.outro');
    A.forEach((a, i) => {
      const el = document.createElement('article'); el.className = 'stall asset'; el.dataset.key = a.key; el.style.setProperty('--tint', a.tint);
      el.innerHTML = `<div class="gate" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
        <div class="obj"><img src="${a.img}" alt="${a.name}" loading="lazy"></div>
        <div class="info">
          <p class="kick mono">Pool ${i + 1} of 4 · STABLE / ${a.sym}</p>
          <h3>${a.name}</h3>
          <p class="what">${a.what}</p>
          <div class="px"><b class="mono" data-price="${a.key}" data-odo>${DASH}</b><span class="mono" data-chg="${a.key}"></span><em>live · Jupiter</em></div>
          <dl class="facts">
            <div><dt>Paid in</dt><dd>${a.sym} · ${a.issuer}</dd></div>
            <div><dt>Fee tier</dt><dd>${nf(0).format(C.poolFeePct)}% · ${keepPct}% stays locked</dd></div>
            <div><dt>Liquidity</dt><dd data-locked="${a.key}">Burn &amp; Earn at creation</dd></div>
            <div><dt>Raydium pool</dt><dd data-pool="${a.key}">${a.pool ? `<a href="${solscan(a.pool)}" target="_blank" rel="noopener">${short(a.pool)}</a>` : DASH}</dd></div>
            <div><dt>Pool TVL</dt><dd data-tvl="${a.key}">${DASH}</dd></div>
            <div><dt>Fees, 24h</dt><dd data-fees="${a.key}">${DASH}</dd></div>
            <div><dt>Token type</dt><dd>${a.program === 't22' ? 'Token-2022' : 'SPL Token'}</dd></div>
            <div><dt>Raydium whitelist</dt><dd data-support="${a.key}">${a.program === 't22' ? DASH : 'Not needed'}</dd></div>
          </dl>
        </div>
        <div class="lockbadge">${lockSvg}<span>LOCKED</span></div>`;
      $('#track').insertBefore(el, outro);
    });
    $('#stallDots').innerHTML = $$('#track .stall').map(() => '<i></i>').join('');
  }
  function paintStalls() {
    for (const a of A) {
      const p = price(a), c = chg(a);
      $$(`[data-price="${a.key}"]`).forEach((el) => { if (p != null) FX.count(el, p, usd, 1100); else el.textContent = usd(p); });
      $$(`[data-chg="${a.key}"]`).forEach((el) => { el.textContent = c == null ? '' : pct(c) + ' 24h'; el.className = 'mono ' + cls(c); });
      if (a.program === 't22' && a.key in L.support) $$(`[data-support="${a.key}"]`).forEach((el) => (el.textContent = L.support[a.key] ? 'On chain ✓' : 'Not whitelisted'));
      const pool = L.pools[a.key], lk = L.locks[a.key];
      if (pool) {
        $$(`[data-tvl="${a.key}"]`).forEach((el) => (el.textContent = usd(pool.tvl)));
        $$(`[data-fees="${a.key}"]`).forEach((el) => (el.textContent = usd(pool.day && pool.day.volumeFee)));
      }
      if (lk) $$(`[data-locked="${a.key}"]`).forEach((el) => (el.textContent = lk.pct == null ? DASH : lk.pct >= 99 ? `${nf(2).format(lk.pct)}% in Burn & Earn ✓` : `${nf(2).format(lk.pct)}% locked`));
    }
  }

  // ---------- ticker
  function paintTicker() {
    const items = A.map((a) => `<span class="tk" style="--c:${a.tint}"><i></i>${a.name.toUpperCase()} <b>${a.sym}</b> ${usd(price(a))} <em class="${cls(chg(a))}">${pct(chg(a))}</em></span>`).join('');
    const sol = L.sol ? `<span class="tk"><i style="--c:#f6eedc"></i>SOL <b>${usd(L.sol)}</b></span>` : '';
    $('#ticker').innerHTML = (items + sol).repeat(4);
  }

  // ---------- duel
  function paintDuel() {
    const tr = L.trending;
    if (tr && tr.length) {
      const scale = (v) => Math.max(-1, Math.min(1, (v || 0) / 100));
      $('#tiles').innerHTML = tr.map((t, i) => {
        const bars = [t.c24, t.c6, t.c1, t.c5].map((v, k) => { const h = Math.max(1.5, Math.abs(scale(v)) * 10); const up = (v || 0) >= 0; return `<rect x="${4 + k * 26}" y="${up ? 11 - h : 11}" width="18" height="${h}" rx="1.5" fill="${up ? '#5fe3a1' : '#ff6b5e'}" opacity="${v == null ? .2 : .9}"/>`; }).join('');
        return `<div class="tile" style="--j:${(i * 7) % 5 / 5}"><b class="${cls(t.c1)}">${pct(t.c1, 1)}</b><small>#${i + 1} · 1H</small><svg viewBox="0 0 110 22" preserveAspectRatio="none"><line x1="0" y1="11" x2="110" y2="11" stroke="rgba(255,255,255,.12)"/>${bars}</svg></div>`;
      }).join('');
      const avg = tr.reduce((s, t) => s + Math.abs(t.c1), 0) / tr.length;
      FX.count($('#chaosAvg'), avg, (v) => nf(1).format(v) + '%');
      L._chaosAvg = avg;
    } else if (tr) { $('#tiles').innerHTML = `<p class="note">Jupiter didn't return trending coins just now.</p>`; }
    const have = A.filter((a) => chg(a) != null);
    $('#calm').innerHTML = A.map((a) => {
      const c = chg(a), y = 14 - Math.max(-1, Math.min(1, (c || 0) / 100)) * 12;
      return `<div class="crow" style="--c:${a.tint}"><img src="${a.img}" alt=""><div><h4>${a.name}</h4><p>${a.sym} · ${a.issuer}</p></div><div class="v"><b>${usd(price(a))}</b><span class="${cls(c)}">${pct(c)}</span></div>
        <svg viewBox="0 0 600 28" preserveAspectRatio="none"><line x1="0" y1="14" x2="600" y2="14" stroke="rgba(246,238,220,.08)"/><path d="M0 14 C 200 14, 400 ${y}, 600 ${y}"/></svg></div>`;
    }).join('') + `<p class="note" style="margin-top:4px">Lines are drawn on the same scale as the trench bars: ±100% fills the height.</p>`;
    if (have.length) {
      const avg = have.reduce((s, a) => s + Math.abs(chg(a)), 0) / have.length;
      FX.count($('#calmAvg'), avg, (v) => nf(2).format(v) + '%');
      if (L._chaosAvg && avg > 0 && $('#ratio')) $('#ratio').textContent = `The trenches moved ${nf(0).format(L._chaosAvg / avg)}× more in one hour than the Stable did in a day.`;
    }
  }

  // ---------- payday calculator
  const calc = { per: 1 };
  const TIERS = [0.25, 0.3, 0.5, 1, 1.5, 2, 2.5, 4]; // Raydium CPMM fee tiers open to anyone (api-v3 /main/cpmm-config, 16 Dec 2026)
  function fill(r) { const p = (r.value - r.min) / (r.max - r.min) * 100; r.style.setProperty('--f', p + '%'); }
  function paintCalc() {
    const bag = +$('#iBag').value, vol = +$('#iVol').value, fee = TIERS[+$('#iFee').value] || C.poolFeePct, elig = Math.max(+$('#iElig').value, bag);
    $$('.calc input[type=range]').forEach(fill);
    $('#oBag').textContent = big(bag) + ' $STABLE'; $('#oVol').textContent = usd(vol) + ' / day'; $('#oFee').textContent = nf(2).format(fee) + '%'; $('#oElig').textContent = big(elig);
    const share = bag / elig, keep = keepPct / 100 / 2, d = calc.per; // half of what the lock earns comes out as the asset
    let total = 0, burn = 0;
    $('#payrows').innerHTML = A.map((a) => {
      const usdv = vol * fee / 100 * keep * share * d; total += usdv; burn += vol * fee / 100 * keep * d; const p = price(a);
      const u = p ? usdv / p : null;
      return `<div class="prow"><img src="${a.img}" alt=""><div><h4>${a.name}</h4><p>${a.sym} · pool fees ${usd(vol * fee / 100 * d)}</p></div><div class="v"><b>${u == null ? DASH : units(u) + ' ' + (a.key === 'gold' ? 'oz' : a.sym)}</b><span>${usd(usdv)}</span></div></div>`;
    }).join('');
    FX.count($('#payTotal'), total, usd, 450);
    $('#payShare').textContent = `your share of each split: ${nf(3).format(share * 100)}% · per ${d === 1 ? 'day' : d === 7 ? 'week' : 'month'}`;
    $('#payBurn').textContent = `Same ${d === 1 ? 'day' : d === 7 ? 'week' : 'month'}: ${usd(burn)} of $STABLE burned across the four pools.`;
  }
  function bindCalc() {
    $$('.calc input[type=range]').forEach((r) => r.addEventListener('input', paintCalc));
    $$('.per button').forEach((b) => b.addEventListener('click', () => { $$('.per button').forEach((x) => x.classList.toggle('on', x === b)); calc.per = +b.dataset.per; paintCalc(); }));
    $('#iFee').value = Math.max(0, TIERS.indexOf(C.poolFeePct));
    paintCalc();
  }

  // ---------- wallet
  const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
  async function check(addr) {
    const out = $('#wres');
    if (!B58.test(addr)) { out.innerHTML = `<p class="err">That isn't a Solana address.</p>`; return; }
    out.innerHTML = `<div class="wcard"><p class="mono">Reading ${short(addr)} from Solana…</p></div>`;
    try {
      const w = await L.walletBalances(addr);
      const st = C.ca ? w.tokens[C.ca] : null;
      const minOk = st ? st.ui >= C.minHold : false;
      let assetUsd = 0;
      const cells = A.map((a) => { const t = w.tokens[a.mint]; const v = t && price(a) ? t.ui * price(a) : null; if (v) assetUsd += v; return `<div><small>${a.name} · ${a.sym}</small><b>${t ? units(t.ui) : DASH}</b><em>${v == null ? '' : usd(v)}</em></div>`; }).join('');
      const got = {}; (L.ledger || []).forEach((r) => r.paid.forEach((p) => { if (p.owner === addr) got[r.asset] = (got[r.asset] || 0) + p.raw / 10 ** r.dec; }));
      const gotTxt = Object.keys(got).length ? A.filter((a) => got[a.key]).map((a) => `${units(got[a.key])} ${a.sym}`).join(' · ') : (L.ledger && L.ledger.length ? 'Nothing from STABLE rounds yet' : 'No rounds have run yet');
      out.innerHTML = `<div class="wcard">
        <div class="whead"><h3>Wallet</h3><a class="mono" href="${solscan(addr)}" target="_blank" rel="noopener">${addr}</a></div>
        <div class="wstat">
          <div><small>$STABLE</small><b>${st ? big(st.ui) : DASH}</b><em>${C.ca ? (st ? (minOk ? 'Eligible for payouts' : `Under ${big(C.minHold)}: not paid yet`) : 'None held') : 'Coin not launched yet'}</em></div>
          <div><small>Share of supply</small><b>${st ? nf(4).format(st.ui / 1e9 * 100) + '%' : DASH}</b><em>of 1B</em></div>
          <div><small>SOL</small><b>${w.sol == null ? DASH : nf(4).format(w.sol)}</b><em>${w.sol != null && L.sol ? usd(w.sol * L.sol) : ''}</em></div>
          <div><small>Real assets held</small><b>${usd(assetUsd)}</b><em>gold · silver · oil · dollars</em></div>
        </div>
        <div class="wstat">${cells}</div>
        <p class="wnote">Received from STABLE rounds: <b>${gotTxt}</b></p>
      </div>`;
    } catch (e) { out.innerHTML = `<div class="wcard"><p class="err">Solana didn't answer just now (${e.message || 'network'}). Try again in a moment.</p></div>`; }
  }
  function bindWallet() {
    $('#wform').addEventListener('submit', (e) => { e.preventDefault(); check($('#waddr').value.trim()); });
    $('#wconnect').addEventListener('click', async () => {
      const s = await window.WALLET.picker(); if (!s) return;
      if (s.error) { toast(s.error); return; }
      $('#waddr').value = s.address; check(s.address);
    });
  }

  // ---------- ledger
  let lf = 'all';
  function paintLedger() {
    const t = $('#ltable'); const rows = (L.ledger || []).filter((r) => lf === 'all' || (lf === 'burn' ? r.kind === 'burn' : r.kind !== 'burn' && r.asset === lf));
    if (L.ledger === null) { t.innerHTML = `<div class="lempty"><p class="mono">Reading the tag address…</p></div>`; return; }
    if (!rows.length) {
      t.innerHTML = lf === 'burn' ? `<div class="lempty"><b>No burns yet.</b>Every round burns the $STABLE side of its harvest. The first burn appears here with its transaction and amount.</div>`
        : `<div class="lempty"><b>No rounds yet.</b>The first payout appears here with its transaction, wallets and amounts${lf !== 'all' ? ' for ' + byKey[lf].name.toLowerCase() : ''}.</div>`; return;
    }
    t.innerHTML = `<div class="lrow head"><span>When</span><span>Round</span><span>Asset</span><span>Paid</span><span>Tx</span></div>` + rows.slice(0, 40).map((r) => {
      if (r.kind === 'burn') return `<div class="lrow burn"><span>${r.time ? ago(r.time) : DASH}</span><span>#${r.round}</span><span>Burn${byKey[r.asset] ? ' · ' + byKey[r.asset].name : ''}</span><span>${big(r.burned / 10 ** r.dec)} $STABLE burned</span><a href="${solscan(r.sig, 'tx')}" target="_blank" rel="noopener">${short(r.sig)}</a></div>`;
      const a = byKey[r.asset]; const sum = r.paid.reduce((s, p) => s + p.raw, 0) / 10 ** r.dec;
      return `<div class="lrow"><span>${r.time ? ago(r.time) : DASH}</span><span>#${r.round} · ${r.part}</span><span style="color:${a ? a.tint : 'inherit'}">${a ? a.name : r.asset}</span><span>${units(sum)} ${a ? a.sym : ''} → ${r.paid.length} wallets</span><a href="${solscan(r.sig, 'tx')}" target="_blank" rel="noopener">${short(r.sig)}</a></div>`;
    }).join('');
  }
  function bindLedger() {
    $('#tagLink').textContent = C.tag; $('#tagLink').href = solscan(C.tag);
    $$('#lfilter button').forEach((b) => b.addEventListener('click', () => { lf = b.dataset.f; $$('#lfilter button').forEach((x) => x.classList.toggle('on', x === b)); paintLedger(); }));
  }

  // ---------- papers
  const EXT = { scaledUiAmountConfig: 'Scaled UI amount', metadataPointer: 'Metadata pointer', tokenMetadata: 'On-chain metadata', pausableConfig: 'Pausable', defaultAccountState: 'Default account state', confidentialTransferMint: 'Confidential transfers', transferHook: 'Transfer hook', transferFeeConfig: 'Transfer fee', permanentDelegate: 'Permanent delegate' };
  function renderPapers() {
    $('#paperGrid').innerHTML = A.map((a) => `<article class="paper rv" data-rv style="--tint:${a.tint}" data-paper="${a.key}">
      <span class="live"><i></i>live</span>
      <div class="paper-top"><img src="${a.img}" alt=""><div><h3>${a.name}</h3><p>${a.sym} · ${a.issuer} · ${a.kind}</p></div></div>
      <p class="back">${a.backing}</p>
      <dl class="prows" data-rows="${a.key}"><div class="wide"><dt>Reading Solana…</dt><dd></dd></div></dl>
    </article>`).join('');
  }
  function paintPapers() {
    for (const a of A) {
      const m = L.mints[a.mint], t = L.tokens[a.mint], p = L.prices[a.mint]; const el = $(`[data-rows="${a.key}"]`); if (!el) continue;
      const info = m && m.info; const exts = info && info.extensions ? info.extensions : [];
      const ex = Object.fromEntries(exts.map((e) => [e.extension, e.state || {}]));
      const supply = info ? Number(info.supply) / 10 ** info.decimals : null;
      const row = (k, v, wide) => `<div${wide ? ' class="wide"' : ''}><dt>${k}</dt><dd>${v}</dd></div>`;
      let h = '';
      h += row('Price', p ? `${usd(p.usd)} <span class="${cls(p.chg)}">${pct(p.chg)}</span>` : DASH);
      h += row('Supply on Solana', supply == null ? DASH : big(supply) + ' ' + (a.key === 'gold' ? 'oz' : a.sym));
      h += row('Holders', t && t.holderCount ? nf(0).format(t.holderCount) : DASH);
      h += row('Liquidity on Solana', t && t.liquidity ? usd(t.liquidity) : DASH);
      h += row('Token program', m ? (m.owner.startsWith('Tokenz') ? 'Token-2022' : 'SPL Token') : DASH);
      h += row('Decimals', info ? info.decimals : DASH);
      h += row('Freeze authority', info ? (info.freezeAuthority ? `Yes · <a href="${solscan(info.freezeAuthority)}" target="_blank" rel="noopener">${short(info.freezeAuthority)}</a>` : 'None') : DASH);
      h += row('Mint authority', info ? (info.mintAuthority ? `Yes · <a href="${solscan(info.mintAuthority)}" target="_blank" rel="noopener">${short(info.mintAuthority)}</a>` : 'None') : DASH);
      if (exts.length) {
        h += row('Extensions', exts.map((e) => EXT[e.extension] || e.extension).join(', '), true);
        if (ex.pausableConfig) h += row('Paused right now', ex.pausableConfig.paused ? '<b class="dn">Yes</b>' : 'No');
        if (ex.defaultAccountState) h += row('New accounts start', ex.defaultAccountState.accountState || DASH);
        if (ex.transferHook) h += row('Transfer hook program', ex.transferHook.programId ? short(ex.transferHook.programId) : 'None set');
        if (ex.scaledUiAmountConfig) h += row('UI multiplier', ex.scaledUiAmountConfig.multiplier || DASH);
      }
      const sp = C.raydium.support[a.key];
      h += row('Raydium pools', a.program === 't22' ? (a.key in L.support ? (L.support[a.key] ? `Whitelisted on chain ✓ · <a href="${solscan(sp)}" target="_blank" rel="noopener">${short(sp)}</a>` : 'Not whitelisted') : DASH) : 'Classic SPL token · accepted as is', a.program === 't22');
      const dp = L.depth[a.key];
      if (dp) h += row('On Raydium today', dp.count ? `${nf(0).format(dp.count)}${dp.more ? '+' : ''} pool${dp.count === 1 ? '' : 's'} · ${dp.top && dp.top.tvl >= 1 ? `deepest <a href="${solscan(dp.top.id)}" target="_blank" rel="noopener">${dp.top.pair}</a> · TVL ${usd(dp.top.tvl)}` : 'none holds liquidity yet'}` : 'No Raydium pool yet. STABLE / ' + a.sym + ' would be the first.', true);
      h += row('Mint', `<a href="${solscan(a.mint, 'token')}" target="_blank" rel="noopener">${a.mint}</a>`, true);
      el.innerHTML = h;
    }
  }

  // ---------- lock rows + rules
  function paintLock() {
    $('#lockRows').innerHTML = A.map((a) => {
      const lk = L.locks[a.key];
      const v = !a.pool ? 'Created at launch' : lk ? (lk.pct == null ? DASH : `${nf(2).format(lk.pct)}% of LP locked${lk.pct >= 99 ? ' ✓' : ''}`) : 'Reading the chain…';
      return `<div class="lockrow"><span>STABLE / ${a.sym}</span><b>${lk ? `<a href="${solscan(lk.vault)}" target="_blank" rel="noopener">${v}</a>` : v}</b></div>`;
    }).join('');
  }
  function renderRules() {
    const rows = [
      ['Pools', `<b>Four</b> Raydium CPMM pools: STABLE / ${A.map((a) => a.sym).join(', STABLE / ')}.`],
      ['Fee tier', `<b>${nf(0).format(C.poolFeePct)}%</b> per swap, Raydium's 1% config (index 1, read on chain).`],
      ["Raydium's cut", `<b>${C.raydiumProtocol + C.raydiumTreasury}%</b> of each fee: ${C.raydiumProtocol}% protocol, ${C.raydiumTreasury}% treasury. The other <b>${keepPct}%</b> stays in the pool with the locked liquidity.`],
      ['Liquidity', "All LP tokens go into <b>Raydium's Burn &amp; Earn</b> locker when each pool is created. They can never be withdrawn."],
      ['Harvest', 'The four <b>Raydium Fee Keys</b>, held by the operator, take out only the fees. They come out as both tokens of the pool.'],
      ["Holders' cut", '<b>100%</b> of the asset side of every harvest, paid in that asset.'],
      ['$STABLE side', '<b>Burned</b> in the same round, memo <code>stable:burn:round:asset</code>. Never sold, never paid out.'],
      ['Main-market creator fees', 'Any creator fees $STABLE earns on its own Raydium market are claimed, bought into the four assets on Jupiter and added to the next round.'],
      ['Who gets paid', `Every wallet holding <b>${nf(0).format(C.minHold)} $STABLE</b> or more at the snapshot.`],
      ['Left out', 'Pools, vaults, lockers and other program-owned accounts (off-curve owners), the operator, and any wallet listed in the config.'],
      ['Split', 'By bag size, separately for each asset.'],
      ['Small shares', `A share worth under <b>$${C.dustUsd.toFixed(2)}</b> isn't sent. It rolls into the next round.`],
      ['Transactions', `${C.perTx} wallets per transaction, each with the memo <code>stable:pay:round:asset:part</code> and 0 SOL sent to the tag address.`],
      ['Paused asset', "If an issuer pauses a token, that asset's share waits. It is never swapped into something else."],
      ['Operator', C.operator ? `<a class="mono" href="${solscan(C.operator)}" target="_blank" rel="noopener">${C.operator}</a> holds the four Fee Keys and signs every round.` : 'One wallet holds the four Fee Keys and signs every round. Its address is published here at launch.']
    ];
    $('#rtable').innerHTML = rows.map(([k, v]) => `<div class="rrow"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  }

  // ---------- menu
  function bindMenu() {
    const b = $('#burger'), m = $('#menu');
    b.addEventListener('click', () => { const open = m.hidden; m.hidden = !open; b.setAttribute('aria-expanded', String(open)); document.body.style.overflow = open ? 'hidden' : ''; });
    m.addEventListener('click', (e) => { if (e.target.closest('a')) { m.hidden = true; b.setAttribute('aria-expanded', 'false'); document.body.style.overflow = ''; } });
  }

  // ---------- load + refresh
  const ping = () => document.dispatchEvent(new Event('stable:data'));
  async function safe(f) { try { await f(); } catch (e) { console.warn('[stable]', e && e.message); } ping(); }
  async function refreshPrices() { await safe(L.loadPrices); paintTicker(); paintStalls(); paintDuel(); paintCalc(); paintPapers(); ping(); }
  async function boot() {
    launchBits(); renderStalls(); renderPapers(); renderRules(); paintLock(); bindCalc(); bindWallet(); bindLedger(); bindMenu();
    FX.start(); paintLedger();
    await refreshPrices();
    safe(async () => { await L.loadTrending(); paintDuel(); });
    safe(async () => { await L.loadTokens(); paintPapers(); });
    safe(async () => { await L.loadMints(); paintPapers(); paintStalls(); });
    safe(async () => { await L.loadPools(); paintStalls(); paintLock(); paintPapers(); });
    safe(async () => { await L.loadDepth(); paintPapers(); });
    safe(async () => { await L.loadLedger(); paintLedger(); }).then(() => { if (L.ledger === null) { L.ledger = []; paintLedger(); } });
    setInterval(refreshPrices, 30000);
    setInterval(() => safe(async () => { await L.loadTrending(); paintDuel(); }), 60000);
    setInterval(() => safe(async () => { await L.loadPools(); paintStalls(); paintLock(); }), 60000);
    setInterval(() => safe(async () => { await L.loadLedger(); paintLedger(); }), 90000);
    setInterval(() => safe(async () => { await L.loadDepth(); paintPapers(); }), 600000);
    FX.reveal();
  }
  document.addEventListener('DOMContentLoaded', boot);
})();
