// STABLE live data: Jupiter (prices, token stats, trending), Solana RPC (mints, balances, holders, ledger), Meteora (pools).
// Every read can fail; callers show a dash when it does. Nothing here is simulated.
(function () {
  const C = window.STABLE;
  const JUP = 'https://lite-api.jup.ag';
  const MET = 'https://damm-v2.datapi.meteora.ag';
  const SOL = 'So11111111111111111111111111111111111111112';
  // Meteora token-badge accounts (PDA ['token_badge', mint] under the DAMM v2 program), derived offline
  const BADGE = { silver: 'CVsDtYU9cZorwR6RQVAPCRoiJWibrY289EXvonwLxhvm', oil: 'SdtXubGUhXQ8pDXbDXJe66r2cMoMf352dQ3chFHJYZG', gold: '2dukzcB6iG4bTFz7A6ekXtKvRftNfiDiGpFTm2zDRCUV' };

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
    badges: {},      // asset key -> true/false
    pools: {},       // asset key -> meteora pool json
    proof: null,     // the live USOon-USDC DAMM v2 pool
    trending: null,
    ledger: null,
    sol: null,
    rpc, rpcBatch, getJSON, SOL,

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
      const keys = Object.keys(BADGE);
      const b = await rpc('getMultipleAccounts', [keys.map((k) => BADGE[k]), { encoding: 'base64', dataSlice: { offset: 0, length: 0 } }]);
      b.value.forEach((acc, i) => { L.badges[keys[i]] = !!(acc && acc.owner === C.dammProgram); });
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
    async loadPools() {
      const jobs = C.assets.filter((a) => a.pool).map(async (a) => { try { L.pools[a.key] = await getJSON(MET + '/pools/' + a.pool); } catch (e) { L.pools[a.key] = null; } });
      jobs.push((async () => { try { L.proof = await getJSON(MET + '/pools/' + C.proofPool); } catch (e) { L.proof = null; } })());
      await Promise.all(jobs); return L.pools;
    },
    // all payout transactions: they all send 0 SOL to the tag address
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
      for (const l of tx.meta.logMessages || []) { const m = /Memo \(len \d+\): "(stable:pay:[^"]+)"/.exec(l); if (m) { text = m[1]; break; } }
      if (!text) return null;
      const [, , round, asset, part] = text.split(':');
      const signer = tx.transaction.message.accountKeys[0].pubkey || tx.transaction.message.accountKeys[0];
      if (C.operator && signer !== C.operator) return null; // only rounds signed by the published operator count
      const pre = new Map(); for (const b of tx.meta.preTokenBalances || []) pre.set(b.accountIndex, b);
      const paid = []; let mint = null, dec = 0;
      for (const b of tx.meta.postTokenBalances || []) {
        if (b.owner === signer) continue;
        const a0 = pre.has(b.accountIndex) ? Number(pre.get(b.accountIndex).uiTokenAmount.amount) : 0;
        const a1 = Number(b.uiTokenAmount.amount);
        if (a1 > a0) { paid.push({ owner: b.owner, raw: a1 - a0 }); mint = b.mint; dec = b.uiTokenAmount.decimals; }
      }
      return { sig: tx.transaction.signatures[0], time: tx.blockTime, round, asset, part, mint, dec, paid };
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
