// STABLE: everything the site reads lives here. Set the launch values, redeploy, done.
window.STABLE = {
  name: 'STABLE',
  ticker: 'STABLE',

  // ---- set at launch -------------------------------------------------------
  ca: null,          // $STABLE mint address
  x: null,           // https://x.com/<handle>
  operator: null,    // the wallet that holds the four Raydium Fee Keys, harvests the fees and signs payout rounds
  exclude: [],       // extra wallets left out of payouts (dev, team, CEX), besides pools and program accounts

  // ---- rules ---------------------------------------------------------------
  poolFeePct: 1,     // the fee tier of each asset pool, in % per swap (Raydium CPMM config index 1)
  raydiumProtocol: 12, // Raydium's protocol share of every fee, in % (on chain: protocol_fee_rate 120000)
  raydiumTreasury: 4,  // Raydium's treasury share of every fee, in % (on chain: fund_fee_rate 40000)
                       // the other 84% stays in the pool with the locked liquidity; a harvest takes it out as both tokens:
                       // the asset side is paid to holders, the $STABLE side is burned
  minHold: 500000,   // $STABLE needed at the snapshot to be paid (0.05% of 1B)
  dustUsd: 0.25,     // a share worth less than this rolls into the next round
  perTx: 7,          // wallets paid per transaction

  // every payout transaction sends 0 SOL to this address, so the ledger can find all of them; nobody holds its key
  tag: 'AZkzw1vK5JU9Gcq1Hr9CqnRnvLKgZM9d1EYz14BeeqCh',

  rpc: ['https://solana-rpc.publicnode.com', 'https://api.mainnet-beta.solana.com'],

  // ---- Raydium, read and checked on chain on 16 Dec 2026 ---------------------
  raydium: {
    cpmm: 'CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C',       // Raydium CPMM: the standard constant-product pools
    feeConfig: 'G95xxie3XbkCqtE39GgQ9Ggc7xBC8Uceve7HFDEFApkc',  // the 1% fee tier (AmmConfig index 1)
    locker: 'LockrWmn6K5twhz3y9w1dQERbmgSaRkfnTeTKbpofwE',      // Burn & Earn, Raydium's liquidity locker
    lockAuth: '3f7GcQFG397GAaEnv51zR6tsTVihYRydnydDD1cXekxH',    // owns the vault that holds every locked CPMM LP token
    // whitelist accounts for the Token-2022 assets: PDA ['support_mint', mint] under the CPMM program
    support: { silver: '9pFp2AFNxVh1bMt3d4UmEzAzQH29L4hFkYcaKdjh3brc', oil: '8rZHme6QzWiuLPajuhoYWct3CLspKv9MzZiibXGaWoEc' }
  },

  // ---- the four assets, one locked pool each ----------------------------------
  // pool: the Raydium CPMM pool id (STABLE / asset, 1% tier), filled in once it is created and its LP is locked with Burn & Earn
  // feeKey: the Raydium Fee Key NFT mint that Burn & Earn gives for that pool (optional, shown as a link)
  assets: [
    {
      key: 'gold', name: 'Gold', sym: 'XAUt0', unit: 'oz', unitLong: 'troy ounces',
      mint: 'AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P', dec: 6, program: 'spl',
      issuer: 'Tether', img: 'assets/img/gold.webp', tint: '#e2b454',
      what: 'Tether Gold. One token is one troy ounce of physical gold, held in a vault in Switzerland.',
      backing: 'Allocated London Good Delivery gold bars, held by Tether in Switzerland. On Solana it is XAUt0, the omnichain version of XAUt moved over LayerZero.',
      kind: 'Physical metal', pool: null, feeKey: null
    },
    {
      key: 'silver', name: 'Silver', sym: 'SLVon', unit: 'SLVon', unitLong: 'tokenized SLV shares',
      mint: 'iy11ytbSGcUnrjE6Lfv78TFqxKyUESfku1FugS9ondo', dec: 9, program: 't22',
      issuer: 'Ondo Global Markets', img: 'assets/img/silver.webp', tint: '#cfd8dc',
      what: 'iShares Silver Trust, tokenized by Ondo. Tracks the SLV fund, which holds silver bullion in vaults.',
      backing: 'Each token tracks one share of the iShares Silver Trust (SLV), held for Ondo by a US broker-dealer. SLV itself holds physical silver.',
      kind: 'Fund backed by silver bars', pool: null, feeKey: null
    },
    {
      key: 'oil', name: 'Oil', sym: 'USOon', unit: 'USOon', unitLong: 'tokenized USO shares',
      mint: 'rpydAzWdCy85HEmoQkH5PVxYtDYQWjmLxgHHadxondo', dec: 9, program: 't22',
      issuer: 'Ondo Global Markets', img: 'assets/img/oil.webp', tint: '#2fbf7f',
      what: 'United States Oil Fund, tokenized by Ondo. Tracks USO, which holds front-month WTI crude oil futures.',
      backing: 'Each token tracks one share of the United States Oil Fund (USO), held for Ondo by a US broker-dealer. USO holds WTI crude futures contracts, not barrels.',
      kind: 'Fund that holds oil futures', pool: null, feeKey: null
    },
    {
      key: 'usd', name: 'Dollars', sym: 'USDC', unit: 'USDC', unitLong: 'dollars',
      mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', dec: 6, program: 'spl',
      issuer: 'Circle', img: 'assets/img/coin.webp', tint: '#96ebbe',
      what: 'USD Coin from Circle. One token redeems for one US dollar.',
      backing: 'Cash and short-dated US Treasuries, mostly in the Circle Reserve Fund, with monthly reports by an independent accounting firm.',
      kind: 'Digital dollar', pool: null, feeKey: null
    }
  ]
};
