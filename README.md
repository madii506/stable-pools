# STABLE

The only stable thing in the trenches. Hold $STABLE and get paid in gold, silver, oil and dollars. One locked pool per asset.

The site is a static site: no build step and no server code. Every live number is read in the visitor's browser from Jupiter, Solana RPC and Meteora's API.

## What's in here

| Path | What it is |
|---|---|
| `index.html` | The site: hero, trenches vs stable, four pools, how it works, payday calculator, wallet check, ledger, asset papers, the lock, rules, risks, FAQ |
| `console.html` | Operator console: snapshot holders, preview a round, sign it in your wallet and send it |
| `assets/js/config.js` | **The only file you edit**: contract address, X, operator wallet, the four pool addresses, rules |
| `assets/js/payout.js` | The payout engine: plan by bag size, then transactions (create the token account if missing, transferChecked, memo, tag). The tests run the same file |
| `assets/js/live.js` | Live reads: Jupiter prices, tokens and trending; Solana mints, balances, holders and ledger; Meteora pools |
| `assets/vendor/web3.min.js` | @solana/web3.js 1.98.4, used by the console only |
| `../test/payout.test.cjs` | Runs real payout rounds inside LiteSVM (a local Solana VM with the SPL Token, Token-2022, ATA and Memo programs) |

## Deploy (about 2 minutes)

1. Make a new GitHub repo and upload everything in this folder: `index.html`, `console.html`, `favicon.png`, `og.jpg`, `assets/`.
2. Go to vercel.com/new, import the repo and press Deploy. The framework preset is "Other". No build command and no environment variables.
3. In `index.html`, change `content="/og.jpg"` (two places) to the full URL, for example `https://your-domain.vercel.app/og.jpg`, so X shows the card.

## Launch, in order

1. Launch $STABLE on pump.fun.
2. Create the four pools at **meteora.ag/create/dammv2/standard**, one per asset:
   - Token A: $STABLE. Token B: XAUt0, SLVon, USOon or USDC (mints are in `config.js`).
   - Base fee: Fixed, 1% (or the value you set as `poolFeePct`).
   - Fee collection mode: **Quote**, so every fee is taken in the asset.
   - Tick **Permanently lock my liquidity**. Seed both sides.
   - Use the same wallet for all four. That wallet is the operator; it holds the four position NFTs.
3. Fill in `config.js`: `ca`, `x`, `operator`, and `pool` for each asset. Redeploy (push to GitHub).
4. Post the CA on X and on the site at the same moment.

Checked on chain on 16 Dec 2026:
- SLVon and USOon are Token-2022 with extensions that need a Meteora token badge. Both mints already have one: badge accounts `CVsDtYU9…xhvm` (SLVon) and `SdtXubGU…JYZG` (USOon) exist, owned by the DAMM v2 program.
- A USOon–USDC DAMM v2 pool (`GP5xZ6VC…A7iu`) already trades and Jupiter routes through it.
- XAUt0 and USDC are plain SPL tokens, so no badge is needed.
- Ondo's tokens start new accounts as "initialized" and have no transfer-hook program set. Their pause flag is off. That is why payouts to fresh wallets work.

## Paying a round

1. Open each pool on Meteora with the operator wallet and press **Claim fees**. Fees arrive in the asset.
2. Open `/console.html` and connect the operator wallet.
3. **Take snapshot**. This reads every $STABLE account. Public RPCs sometimes refuse this call; if so, paste your own RPC URL (Helius free tier works).
4. Pick an asset and an amount (it defaults to the wallet's balance), then **Preview**. You'll see every wallet paid, the amounts, what rolls over and who is left out and why.
5. **Sign and send**. Transactions are signed in batches of 8 and confirmed one by one. If anything stops, press it again and it resumes where it stopped, so nobody is paid twice.

Each payout transaction pays 7 wallets, carries the memo `stable:pay:<round>:<asset>:<part>`, and sends 0 SOL to the tag address `AZkzw1vK5JU9Gcq1Hr9CqnRnvLKgZM9d1EYz14BeeqCh`. The public ledger finds rounds that way and counts only ones signed by `operator`.

Cost per round: about 0.00001 SOL per transaction, plus about 0.002 SOL rent for each wallet that doesn't hold that asset yet (paid once per wallet per asset).

## Tests

```
cd test && npm install && node payout.test.cjs
```
Result on 16 Dec 2026: **37 passed, 0 failed**. The run covered:
- Two SPL Token mints (6 decimals, like XAUt0 and USDC) and two Token-2022 mints (9 decimals, with a transfer hook with no program, a metadata pointer and default account state, like SLVon and USOon). 21 wallets were paid per asset.
- Pool PDAs and bags under the minimum were left out.
- Every wallet got exactly its planned amount.
- Transactions were at most 1,091 bytes (limit 1,232) and used at most 165k compute units.
- A second round to the same wallets worked.
- Shares under $0.25 rolled over.

## Rules you can change in config.js
`poolFeePct`, `minHold` (500,000), `dustUsd` (0.25), `perTx` (7), `exclude`. The rules table on the site updates from these.
