# STABLE

The only stable thing in the trenches. Hold $STABLE and get paid in gold, silver, oil and dollars. One locked Raydium pool per asset.

The site is a static site: no build step and no server code. Every live number is read in the visitor's browser from Jupiter, Solana RPC and Raydium's API.

## What's in here

| Path | What it is |
|---|---|
| `index.html` | The site: hero, trenches vs stable, live 3D horse, four pools, how it works, arbitrage engine, payday calculator, live converter and routes, wallet check, ledger, launch board, asset papers, the lock, rules, risks, glossary, FAQ |
| `console.html` | Operator console: snapshot holders, plan a round, sign it in your wallet and send it, then burn the $STABLE side |
| `assets/js/config.js` | **The only file you edit**: contract address, X, operator wallet, the four pool addresses, rules. Raydium's program and fee values are in it too, read on chain on 16 Dec 2026 |
| `assets/js/payout.js` | The payout engine: plan by bag size, then transactions (create the token account if missing, transferChecked, memo, tag), and the burn transaction. The tests run the same file |
| `assets/js/live.js` | Live reads: Jupiter prices, tokens and trending; Solana mints, balances, ledger and locks; Raydium pools |
| `assets/vendor/web3.min.js` | @solana/web3.js 1.98.4. The console loads it; the site loads it only once a pool is set, to find each lock vault |
| `assets/vendor/three/` | three.js r170 (MIT) for the live 3D horse; `assets/models/horse.glb` is a CC0 model by Quaternius |
| `../test/payout.test.cjs` | Runs real payout rounds and burns inside LiteSVM (a local Solana VM with the SPL Token, Token-2022, ATA and Memo programs) |

## How the money moves (Raydium)

1. Each asset gets one **Raydium CPMM** pool: STABLE / XAUt0, STABLE / SLVon, STABLE / USOon, STABLE / USDC, on the **1% fee tier** (AmmConfig `G95xxie3XbkCqtE39GgQ9Ggc7xBC8Uceve7HFDEFApkc`, index 1).
2. Every swap pays 1% on the way in. Raydium keeps 16% of it (12% protocol, 4% treasury). The other 84% stays in the pool and belongs to the LP tokens.
3. All LP tokens go into **Burn & Earn** (Raydium's locker, program `LockrWmn6K5twhz3y9w1dQERbmgSaRkfnTeTKbpofwE`). They can never be withdrawn. Burn & Earn gives a **Raydium Fee Key** NFT that can harvest the fees.
4. A harvest pays out both tokens of the pool. The asset side is paid to holders by bag size. The $STABLE side is burned in the same round.

## Deploy (about 2 minutes)

1. Make a new GitHub repo and upload everything in this folder except `node_modules`: `index.html`, `console.html`, `favicon.png`, `og.jpg`, `assets/`.
2. Go to vercel.com/new, import the repo and press Deploy. The framework preset is "Other". No build command and no environment variables.
3. In `index.html`, change `content="/og.jpg"` (two places) to the full URL, for example `https://your-domain.vercel.app/og.jpg`, so X shows the card.

## Launch, in order

1. Launch $STABLE on Raydium (LaunchLab).
2. Create the four pools on Raydium as **standard (CPMM) pools**, one per asset:
   - Base token: $STABLE. Quote token: XAUt0, SLVon, USOon or USDC (mints are in `config.js`).
   - Fee tier: **1%** (or the value you set as `poolFeePct`). Creating a pool costs 0.15 SOL plus rent.
   - Seed both sides. Use the same wallet for all four. That wallet is the operator.
3. Lock 100% of each pool's LP tokens with **Burn & Earn** on Raydium (or the SDK's `cpmm.lockLp`). Keep the four Fee Keys in the operator wallet.
4. Fill in `config.js`: `ca`, `x`, `operator`, and `pool` (plus `feeKey` if you like) for each asset. Push to GitHub; Vercel redeploys.
5. Post the CA on X and on the site at the same moment.

Checked on chain on 16 Dec 2026:
- SLVon and USOon are Token-2022 with extensions that Raydium's CPMM program only accepts with a whitelist account. Both have one: `9pFp2AFN…3brc` (SLVon) and `8rZHme6Q…WoEc` (USOon), PDA `['support_mint', mint]`, owned by the CPMM program. The CLMM program has them too.
- XAUt0 and USDC are classic SPL tokens, so Raydium takes them as they are. XAUt0 already trades in 27 Raydium pools (the deepest, GLDx / XAUt0, held about $427K).
- The 1% config reads `trade_fee_rate 10000`, `protocol_fee_rate 120000`, `fund_fee_rate 40000`, `create_pool_fee 0.15 SOL`, pool creation open.
- Burn & Earn keeps locked LP in the token account of `3f7GcQFG397GAaEnv51zR6tsTVihYRydnydDD1cXekxH` for each LP mint. The site reads that balance against the LP supply to show the locked share. On a LaunchLab-migrated pool checked the same day, 100% of LP sat there, and Raydium's API reported it as 100% burned.
- Ondo's tokens start new accounts as "initialized" and have no transfer-hook program set. Their pause flag is off. That is why payouts to fresh wallets work.

## Paying a round

1. Harvest each locked position with its Fee Key from the operator wallet, on Raydium (or with the SDK's `cpmm.harvestLockLp`). Fees arrive as the asset and $STABLE.
2. Open `/console.html` and connect the operator wallet.
3. **Take snapshot**. This reads every $STABLE account. Public RPCs sometimes refuse this call; if so, paste your own RPC URL (Helius free tier works).
4. Pick an asset and an amount (it defaults to the wallet's balance), then **Show the split**. You'll see every wallet paid, the amounts, what rolls over and who is left out and why.
5. **Sign and send**. Transactions are signed in batches of 8 and confirmed one by one. If anything stops, press it again and it resumes where it stopped, so nobody is paid twice.
6. **Sign and burn** the $STABLE the harvest brought in. One transaction, memo `stable:burn:<round>:<asset>`.

Each payout transaction pays 7 wallets, carries the memo `stable:pay:<round>:<asset>:<part>`, and sends 0 SOL to the tag address `AZkzw1vK5JU9Gcq1Hr9CqnRnvLKgZM9d1EYz14BeeqCh`. Burns send 0 SOL there too. The public ledger finds rounds and burns that way and counts only ones signed by `operator`.

Cost per round: about 0.00001 SOL per transaction, plus about 0.002 SOL rent for each wallet that doesn't hold that asset yet (paid once per wallet per asset).

## Tests

```
cd test && npm install && node payout.test.cjs
```
Result on 16 Dec 2026: **45 passed, 0 failed**. The run covered:
- Two SPL Token mints (6 decimals, like XAUt0 and USDC) and two Token-2022 mints (9 decimals, with a transfer hook with no program, a metadata pointer and default account state, like SLVon and USOon). 21 wallets were paid per asset.
- Pool PDAs and bags under the minimum were left out.
- Every wallet got exactly its planned amount.
- Transactions were at most 1,091 bytes (limit 1,232) and used at most 165k compute units.
- A second round to the same wallets worked.
- Shares under $0.25 rolled over.
- Burns on an SPL Token coin and a Token-2022 coin: the operator balance and the mint supply both fell by exactly the burned amount, the memo was there, about 3,200 compute units. A burn with the wrong decimals was refused.

## Rules you can change in config.js
`poolFeePct`, `minHold` (500,000), `dustUsd` (0.25), `perTx` (7), `exclude`. The rules table on the site updates from these.
