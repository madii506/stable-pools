// STABLE operator console: snapshot -> plan -> build -> sign in the wallet -> send -> confirm, then burn the $STABLE side.
// Uses the same payout.js the tests run.
(function () {
  const C = window.STABLE, L = window.LIVE, web3 = window.solanaWeb3, P = window.StablePayout(web3);
  const $ = (s) => document.querySelector(s);
  const A = C.assets, byKey = Object.fromEntries(A.map((a) => [a.key, a]));
  const short = (s) => (s ? s.slice(0, 4) + '…' + s.slice(-4) : '—');
  const fmt = (raw, dec, d = 6) => (Number(raw) / 10 ** dec).toLocaleString('en-US', { maximumFractionDigits: d });
  const log = (h) => { $('#cLog').insertAdjacentHTML('beforeend', '<div>' + h + '</div>'); };
  const toast = (t) => { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2200); };
  let sess = null, holders = null, planned = null;

  // a custom RPC from the operator (kept in this browser only)
  try { const r = localStorage.getItem('stable:rpc'); if (r) { $('#cRpc').value = r; C.rpc.unshift(r); } } catch (e) {}
  $('#cRpc').addEventListener('change', () => { const v = $('#cRpc').value.trim(); try { localStorage.setItem('stable:rpc', v); } catch (e) {} if (v) C.rpc.unshift(v); toast('RPC saved in this browser'); });

  A.forEach((a) => $('#cAsset').insertAdjacentHTML('beforeend', `<option value="${a.key}">${a.name} · ${a.sym}</option>`));

  async function balances() {
    if (!sess) return;
    try {
      const w = await L.walletBalances(sess.address);
      $('#cPools').innerHTML = A.map((a) => {
        const t = w.tokens[a.mint];
        return `<div>${a.name} · ${a.sym}<b>${t ? fmt(t.raw, t.dec) : '0'}</b>${poolLink(a)}</div>`;
      }).join('');
      const st = C.ca ? w.tokens[C.ca] : null;
      $('#bBal').textContent = C.ca ? `Operator holds ${st ? fmt(st.raw, st.dec) : '0'} $STABLE from harvests.` : 'Set the $STABLE mint (ca) in config.js first.';
      if (st && st.raw > 0n && !$('#bAmt').value) $('#bAmt').value = String(Number(st.raw) / 10 ** st.dec);
      $('#bBurn').disabled = !C.ca || !st || st.raw === 0n;
      const a = byKey[$('#cAsset').value], t = w.tokens[a.mint];
      $('#cBal').textContent = `Operator holds ${t ? fmt(t.raw, t.dec) : '0'} ${a.sym} · ${w.sol == null ? '—' : w.sol.toFixed(4)} SOL for fees and new token accounts (about 0.002 SOL each).`;
      if (t && !$('#cAmt').value) $('#cAmt').value = String(Number(t.raw) / 10 ** t.dec);
    } catch (e) { $('#cBal').textContent = 'Could not read balances: ' + e.message; }
  }
  function poolLink(a) { return a.pool ? `<a href="https://solscan.io/account/${a.pool}" target="_blank" rel="noopener">Raydium pool ${short(a.pool)}</a>` + (a.feeKey ? ` · <a href="https://solscan.io/token/${a.feeKey}" target="_blank" rel="noopener">Fee Key</a>` : '') : '<span class="warn">Pool not set in config.js</span>'; }
  $('#cPools').innerHTML = A.map((a) => `<div>${a.name} · ${a.sym}<b>—</b>${poolLink(a)}</div>`).join('');
  A.forEach((a) => $('#bAsset').insertAdjacentHTML('beforeend', `<option value="${a.key}">${a.name} pool · ${a.sym}</option>`));

  $('#cConnect').addEventListener('click', async () => {
    const s = await window.WALLET.picker(); if (!s) return; if (s.error) return toast(s.error);
    sess = s; $('#cConnect').textContent = short(s.address);
    const okOp = !C.operator || C.operator === s.address;
    $('#cWho').innerHTML = `Connected: <b class="mono">${s.address}</b> (${s.name}). ` + (okOp ? (C.operator ? 'This is the published operator.' : '<span class="warn">No operator is published in config.js yet.</span>') : '<span class="warn">This is not the operator in config.js. Rounds it signs will not show in the public ledger.</span>');
    balances();
  });
  $('#cAsset').addEventListener('change', () => { $('#cAmt').value = ''; planned = null; $('#cPay').disabled = true; balances(); });

  async function nextRound() {
    try { if (L.ledger === null || !L.ledger) await L.loadLedger(200); } catch (e) {}
    const rs = (L.ledger || []).map((r) => Number(r.round)).filter(isFinite);
    return rs.length ? Math.max(...rs) + 1 : 1;
  }

  $('#cSnap').addEventListener('click', async () => {
    if (!C.ca) return toast('Set the $STABLE mint (ca) in config.js first');
    $('#cSnapInfo').textContent = 'Reading every $STABLE account…';
    try {
      const mi = await L.rpc('getAccountInfo', [C.ca, { encoding: 'base64', dataSlice: { offset: 0, length: 0 } }]);
      const prog = mi.value.owner;
      const filters = [{ memcmp: { offset: 0, bytes: C.ca } }]; if (prog === P.TOKEN.toBase58()) filters.unshift({ dataSize: 165 });
      const rows = await L.rpc('getProgramAccounts', [prog, { encoding: 'jsonParsed', filters }], 90000);
      holders = P.holdersFromAccounts(rows);
      $('#cSnapInfo').textContent = `${rows.length} token accounts · ${holders.length} holders · taken ${new Date().toLocaleTimeString()}`;
      if (!$('#cRound').value) $('#cRound').value = String(await nextRound());
    } catch (e) { $('#cSnapInfo').textContent = 'Snapshot failed: ' + e.message + '. Public RPCs can refuse this; set your own RPC above.'; }
  });

  $('#cPlan').addEventListener('click', () => {
    const a = byKey[$('#cAsset').value];
    if (!holders) return toast('Take a snapshot first');
    const amt = Number($('#cAmt').value); if (!(amt > 0)) return toast('Enter an amount');
    const total = BigInt(Math.floor(amt * 10 ** a.dec));
    const priceUsd = L.prices[a.mint] ? L.prices[a.mint].usd : 0;
    const minRaw = BigInt(Math.floor(C.minHold)) * 10n ** BigInt(guessDec());
    planned = { a, ...P.plan({ holders, total, minHold: minRaw, exclude: [C.operator, sess && sess.address].concat(C.exclude || []), isOnCurve: (o) => web3.PublicKey.isOnCurve(new web3.PublicKey(o).toBytes()), decimals: a.dec, priceUsd, dustUsd: C.dustUsd }) };
    const n = Math.ceil(planned.rows.length / C.perTx);
    $('#cPlanOut').innerHTML = `<p class="muted" style="margin-top:12px">${planned.rows.length} wallets paid · ${n} transactions · sending ${fmt(planned.sent, a.dec)} ${a.sym} · ${fmt(planned.rolled, a.dec)} rolls over · ${planned.left.length} left out (${countWhy(planned.left)})</p>
      <div class="tbl"><div><span>Wallet</span><span>Bag</span><span>Paid</span></div>${planned.rows.slice(0, 200).map((r) => `<div><span>${r.owner}</span><span>${fmt(r.bag, guessDec(), 0)}</span><span>${fmt(r.amount, a.dec)} ${a.sym}</span></div>`).join('')}</div>`;
    $('#cPay').disabled = !sess || !planned.rows.length;
    if (!sess) toast('Connect the operator wallet to send');
  });
  const countWhy = (l) => { const m = {}; l.forEach((x) => (m[x.why] = (m[x.why] || 0) + 1)); return Object.entries(m).map(([k, v]) => v + ' ' + k).join(', ') || 'none'; };
  function guessDec() { const t = L.tokens[C.ca]; return t && t.decimals != null ? t.decimals : 6; } // Raydium LaunchLab coins use 6

  const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); };
  async function confirm(sig, ms = 75000) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      const r = await L.rpc('getSignatureStatuses', [[sig], { searchTransactionHistory: false }]);
      const st = r && r.value && r.value[0];
      if (st && st.err) throw new Error(JSON.stringify(st.err));
      if (st && (st.confirmationStatus === 'confirmed' || st.confirmationStatus === 'finalized')) return true;
      await new Promise((res) => setTimeout(res, 1500));
    }
    throw new Error('not confirmed in time');
  }

  $('#cPay').addEventListener('click', async () => {
    if (!sess || !planned) return;
    const a = planned.a, round = Number($('#cRound').value) || 1;
    const txs = P.buildRound({ operator: sess.address, mint: a.mint, decimals: a.dec, program: a.program, rows: planned.rows, round, asset: a.key, tag: C.tag, perTx: C.perTx });
    const from = planned.done || 0;
    $('#cPay').disabled = true; log(`Round ${round} · ${a.name}: ${txs.length - from} of ${txs.length} transactions to sign.`);
    try {
      for (let i = from; i < txs.length; i += 8) {        // fresh blockhash per batch of 8
        const part = txs.slice(i, i + 8);
        const bh = await L.rpc('getLatestBlockhash', [{ commitment: 'confirmed' }]);
        part.forEach((tx) => { tx.recentBlockhash = bh.value.blockhash; tx.feePayer = new web3.PublicKey(sess.address); });
        const signed = await window.WALLET.signAll(sess, part);
        for (let k = 0; k < signed.length; k++) {
          const sig = await L.rpc('sendTransaction', [b64(signed[k]), { encoding: 'base64', preflightCommitment: 'confirmed', maxRetries: 5 }]);
          log(`${i + k + 1}/${txs.length} sent · <a href="https://solscan.io/tx/${sig}" target="_blank" rel="noopener">${short(sig)}</a>`);
          await confirm(sig); planned.done = i + k + 1; log(`${i + k + 1}/${txs.length} confirmed ✓`);
        }
      }
      log(`<b>Round ${round} · ${a.name} done.</b> It shows in the public ledger within a minute.`); toast('Round sent'); $('#cPay').textContent = 'Sign and send';
      planned = null; balances();
    } catch (e) { log(`<span class="err">Stopped: ${e.message}</span> ${planned.done || 0} transactions are confirmed and stay paid. Press Sign and send again to continue from transaction ${(planned.done || 0) + 1}; nobody is paid twice.`); $('#cPay').textContent = 'Resume'; $('#cPay').disabled = false; }
  });

  // ---------- 5 · burn the $STABLE side of the harvest
  const blog = (h) => { $('#bLog').insertAdjacentHTML('beforeend', '<div>' + h + '</div>'); };
  $('#bBurn').addEventListener('click', async () => {
    if (!sess || !C.ca) return toast('Connect the operator wallet');
    const amt = Number($('#bAmt').value); if (!(amt > 0)) return toast('Enter an amount');
    $('#bBurn').disabled = true;
    try {
      const mi = await L.rpc('getAccountInfo', [C.ca, { encoding: 'jsonParsed' }]);
      const prog = mi.value.owner, decimals = mi.value.data.parsed.info.decimals;
      const raw = BigInt(Math.round(amt * 10 ** decimals));
      const w = await L.walletBalances(sess.address); const st = w.tokens[C.ca];
      if (!st || st.raw < raw) throw new Error('the operator holds less $STABLE than that');
      const round = Number($('#bRound').value) || Number($('#cRound').value) || await nextRound();
      const tx = P.buildBurn({ operator: sess.address, mint: C.ca, decimals, program: prog, amount: raw, round, asset: $('#bAsset').value, tag: C.tag });
      const bh = await L.rpc('getLatestBlockhash', [{ commitment: 'confirmed' }]); tx.recentBlockhash = bh.value.blockhash;
      const [signed] = await window.WALLET.signAll(sess, [tx]);
      const sig = await L.rpc('sendTransaction', [b64(signed), { encoding: 'base64', preflightCommitment: 'confirmed', maxRetries: 5 }]);
      blog(`Burn sent · <a href="https://solscan.io/tx/${sig}" target="_blank" rel="noopener">${short(sig)}</a>`);
      await confirm(sig); blog(`<b>Burned ${fmt(raw, decimals)} $STABLE</b> (round ${round}). It shows in the public ledger within a minute.`); toast('Burned');
      $('#bAmt').value = ''; balances();
    } catch (e) { blog(`<span class="err">Not burned: ${e.message}</span>`); $('#bBurn').disabled = false; }
  });

  L.loadPrices().catch(() => {}); L.loadTokens().catch(() => {});
})();
