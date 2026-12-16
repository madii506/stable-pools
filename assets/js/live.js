// STABLE live data: Jupiter (prices, token stats, trending), Solana RPC (mints, balances, holders, ledger, locks), Raydium (pools).
// Every read can fail; callers show a dash when it does. Nothing here is simulated.
(function () {
  const C = window.STABLE;
  const JUP = 'https://lite-api.jup.ag';
  const RAY = 'https://api-v3.raydium.io';
  const SOL = 'So11111111111111111111111111111111111111112';
  const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', ATA = 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL';
  const R = C.raydium;
  // web3.js is only needed to find a lock vault address, so it loads only once a pool exists
  let w3p = null;
  const web3 = () => (window.solanaWeb3 ? Promise.resolve(window.solanaWeb3) : w3p || (w3p = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'assets/vendor/web3.min.js'; s.onload = () => ok(window.solanaWeb3); s.onerror = () => { w3p = null; no(new Error('web3 did not load')); }; document.head.appendChild(s); })));

  const timeout = (ms) => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };
  async function getJSON(url, ms = 12000) { const r = await fetch(url, { signal: timeout(ms) }); if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); }

  let rpcIdx = 0;
  async function rpc(method, params, ms = 15000) {
    let last;
    for (let k = 0; k < C.rpc.length; k++) {
      const url = C.rpc[(rpcIdx + k) % C.rpc.length];
      try {
        const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: timeout(ms) });
        const j = await r.json(); if (j.error) throw new Error(j.error.message || 'rpc error');
        rpcIdx = (rpcIdx + k) % C.rpc.length; return j.result;
      } catch (e) { last = e; }
    }
    throw last;
  }
  async function rpcBatch(calls, ms = 20000) {
    for (let k = 0; k < C.rpc.length; k++) {
      const url = C.rpc[(rpcIdx + k) % C.rpc.length];
      try {
        const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(calls.map((c, i) => ({ jsonrpc: '2.0', id: i, method: c[0], params: c[1] }))), signal: timeout(ms) });
        const j = await r.json(); if (!Array.isArray(j)) throw new Error('no batch');
        const out = []; for (const x of j) out[x.id] = x.result; return out;
      } catch (e) { /* next */ }
    }
    const out = []; for (const c of calls) { try { out.push(await rpc(c[0], c[1])); } catch (e) { out.push(null); } } return out;
  }

  const L = {
    prices: {},      // mint -> {usd, chg}
    tokens: {},      // mint -> jupiter token row
    mints: {},       // mint -> parsed mint info
    support: {},     // asset key -> Raydium whitelist account on chain (Token-2022 assets)
    pools: {},       // asset key -> Raydium pool info (api-v3)
    locks: {},       // asset key -> {lp, vault, supply, locked, pct}: LP tokens held by the Burn & Earn vault, read on chain
    depth: {},       // asset key -> {count, top}: the asset's existing Raydium pools today
    trending: null,
    ledger: null,
    sol: null,
    rpc, rpcBatch, getJSON, SOL, web3,

    async loadPrices() {
      const ids = C.assets.map((a) => a.mint).concat(SOL, C.ca ? [C.ca] : []);
      const j = await getJSON(JUP + '/price/v3?ids=' + ids.join(','));
      for (const id of ids) if (j[id]) L.prices[id] = { usd: j[id].usdPrice, chg: j[id].priceChange24h };
      L.sol = L.prices[SOL] ? L.prices[SOL].usd : null;
      return L.prices;
    },
    async loadTokens() {
      const ids = C.assets.map((a) => a.mint).concat(C.ca ? [C.ca] : []);
      const a = await getJSON(JUP + '/tokens/v2/search?query=' + ids.join(','));
      for (const t of a) L.tokens[t.id] = t;
      return L.tokens;
    },
    async loadMints() {
      const ids = C.assets.map((a) => a.mint);
      const res = await rpc('getMultipleAccounts', [ids, { encoding: 'jsonParsed' }]);
      res.value.forEach((acc, i) => { if (acc) L.mints[ids[i]] = { owner: acc.owner, info: acc.data.parsed.info }; });
      const keys = Object.keys(R.support);
      const b = await rpc('getMultipleAccounts', [keys.map((k) => R.support[k]), { encoding: 'base64', dataSlice: { offset: 0, length: 0 } }]);
      b.value.forEach((acc, i) => { L.support[keys[i]] = !!(acc && acc.owner === R.cpmm); });
      return L.mints;
    },
    async loadTrending() {
      const a = await getJSON(JUP + '/tokens/v2/toptrending/1h?limit=60');
      const skip = new Set(C.assets.map((x) => x.mint).concat(SOL));
      const base = a.filter((t) => !skip.has(t.id) && t.stats1h && typeof t.stats1h.priceChange === 'number' && !(t.tags || []).includes('stable'));
      const memes = base.filter((t) => !t.isVerified && (t.mcap || 0) < 5e7);   // the trenches: unverified coins under $50M, not majors
      L.trending = (memes.length >= 12 ? memes : base).slice(0, 24)
        .map((t) => ({ c5: t.stats5m ? t.stats5m.priceChange : null, c1: t.stats1h.priceChange, c6: t.stats6h ? t.stats6h.priceChange : null, c24: t.stats24h ? t.stats24h.priceChange : null, vol: t.stats1h ? (t.stats1h.buyVolume || 0) + (t.stats1h.sellVolume || 0) : 0 }));
      return L.trending;
    },
    // STABLE's own pools: Raydium's numbers (TVL, 24h fees) plus the lock, read straight from the chain
    async loadPools() {
      const set = C.assets.filter((a) => a.pool); if (!set.length) return L.pools;
      const j = await getJSON(RAY + '/pools/info/ids?ids=' + set.map((a) => a.pool).join(','));
      (j.data || []).forEach((p) => { const a = p && set.find((x) => x.pool === p.id); if (a) L.pools[a.key] = p; });
      await L.loadLocks(set);
      return L.pools;
    },
    // Burn & Earn keeps every locked CPMM LP token in one vault per pool: the token account of the locker authority for that LP mint
    async loadLocks(set) {
      const W = await web3(); const pk = (x) => new W.PublicKey(x);
      const rows = set.map((a) => { const p = L.pools[a.key]; const lp = p && p.lpMint && p.lpMint.address; if (!lp) return null;
        const vault = W.PublicKey.findProgramAddressSync([pk(R.lockAuth).toBuffer(), pk(TOKEN).toBuffer(), pk(lp).toBuffer()], pk(ATA))[0].toBase58(); return { a, lp, vault }; }).filter(Boolean);
      if (!rows.length) return;
      const res = await rpc('getMultipleAccounts', [rows.flatMap((r) => [r.lp, r.vault]), { encoding: 'jsonParsed' }]);
      rows.forEach((r, i) => {
        const m = res.value[2 * i], v = res.value[2 * i + 1];
        const supply = m ? BigInt(m.data.parsed.info.supply) : null, locked = v ? BigInt(v.data.parsed.info.tokenAmount.amount) : 0n;
        L.locks[r.a.key] = { lp: r.lp, vault: r.vault, supply, locked, pct: supply ? Number((locked * 10000n) / supply) / 100 : null };
      });
    },
    // where each asset already trades on Raydium today: how many pools (counted from one page of 30), and the deepest one.
    // USDC is skipped: it is in thousands of pools and needs no proof.
    async loadDepth() {
      await Promise.all(C.assets.filter((a) => a.key !== 'usd').map(async (a, i) => {
        try {
          await new Promise((r) => setTimeout(r, i * 150));
          const j = await getJSON(`${RAY}/pools/info/mint?mint1=${a.mint}&poolType=all&poolSortField=liquidity&sortType=desc&pageSize=30&page=1`);
          const d = j.data || {}; const list = d.data || []; const t = list[0];
          L.depth[a.key] = { count: list.length, more: !!d.hasNextPage, top: t ? { id: t.id, pair: `${t.mintA.symbol}/${t.mintB.symbol}`.replace(/WSOL/g, 'SOL'), tvl: t.tvl, type: t.type } : null };
        } catch (e) { /* keep the last reading */ }
      }));
      return L.depth;
    },
    // every payout and burn transaction: they all send 0 SOL to the tag address
    async loadLedger(limit = 80) {
      if (!C.tag) return (L.ledger = []);
      const sigs = await rpc('getSignaturesForAddress', [C.tag, { limit }]);
      const ok = (sigs || []).filter((s) => !s.err);
      const rows = [];
      for (let i = 0; i < ok.length; i += 20) {
        const part = ok.slice(i, i + 20);
        const txs = await rpcBatch(part.map((s) => ['getTransaction', [s.signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 }]]));
        txs.forEach((tx) => { const r = L.readPayout(tx); if (r) rows.push(r); });
      }
      L.ledger = rows; return rows;
    },
    readPayout(tx) {
      if (!tx || !tx.meta || tx.meta.err) return null;
      let text = null;
      for (const l of tx.meta.logMessages || []) { const m = /Memo \(len \d+\): "(stable:(?:pay|burn):[^"]+)"/.exec(l); if (m) { text = m[1]; break; } }
      if (!text) return null;
      const [, kind, round, asset, part] = text.split(':');
      const signer = tx.transaction.message.accountKeys[0].pubkey || tx.transaction.message.accountKeys[0];
      if (C.operator && signer !== C.operator) return null; // only rounds signed by the published operator count
      const pre = new Map(); for (const b of tx.meta.preTokenBalances || []) pre.set(b.accountIndex, b);
      if (kind === 'burn') { // the $STABLE side of a harvest: how much left the operator's account and was destroyed
        let raw = 0, dec = 0, mint = null;
        for (const b of tx.meta.postTokenBalances || []) {
          if (b.owner !== signer || (C.ca && b.mint !== C.ca) || !pre.has(b.accountIndex)) continue;
          const d = Number(pre.get(b.accountIndex).uiTokenAmount.amount) - Number(b.uiTokenAmount.amount);
          if (d > 0) { raw += d; dec = b.uiTokenAmount.decimals; mint = b.mint; }
        }
        return { kind, sig: tx.transaction.signatures[0], time: tx.blockTime, round, asset, part: '', mint, dec, burned: raw, paid: [] };
      }
      const paid = []; let mint = null, dec = 0;
      for (const b of tx.meta.postTokenBalances || []) {
        if (b.owner === signer) continue;
        const a0 = pre.has(b.accountIndex) ? Number(pre.get(b.accountIndex).uiTokenAmount.amount) : 0;
        const a1 = Number(b.uiTokenAmount.amount);
        if (a1 > a0) { paid.push({ owner: b.owner, raw: a1 - a0 }); mint = b.mint; dec = b.uiTokenAmount.decimals; }
      }
      return { kind: 'pay', sig: tx.transaction.signatures[0], time: tx.blockTime, round, asset, part, mint, dec, paid };
    },
    async walletBalances(owner) {
      const mints = C.assets.map((a) => a.mint).concat(C.ca ? [C.ca] : []);
      const calls = [['getBalance', [owner]]].concat(mints.map((m) => ['getTokenAccountsByOwner', [owner, { mint: m }, { encoding: 'jsonParsed' }]]));
      const res = await rpcBatch(calls);
      const out = { sol: res[0] ? res[0].value / 1e9 : null, tokens: {} };
      mints.forEach((m, i) => {
        const r = res[i + 1]; if (!r) { out.tokens[m] = null; return; }
        let raw = 0n, dec = 0; for (const a of r.value) { const t = a.account.data.parsed.info.tokenAmount; raw += BigInt(t.amount); dec = t.decimals; }
        out.tokens[m] = { raw, dec, ui: Number(raw) / 10 ** dec };
      });
      return out;
    }
  };
  window.LIVE = L;
})();
