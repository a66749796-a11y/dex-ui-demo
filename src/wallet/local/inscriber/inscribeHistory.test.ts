/**
 * inscribeHistory.test.ts — Layer 1 cursed-reinscription 修法单元测试
 *
 * 2026-05-18 wallet-cursed-fix:
 *   验证 ephemeralStore 新增的 inscribe 黑名单 CRUD + dust 阈值常量行为.
 *
 * 用 happy-dom 提供的内存 indexedDB. 每个测试前清表保证隔离.
 */
import { describe, it, expect, beforeEach } from 'vitest'
import {
  addInscribeHistoryBatch,
  loadInscribeHistoryOutpoints,
  loadInscribeHistoryAll,
  clearInscribeHistory,
  type InscribeHistoryRecord,
} from './ephemeralStore'

const TXID_A = 'a'.repeat(64)
const TXID_B = 'b'.repeat(64)
const TXID_C = 'c'.repeat(64)
const ADDR = 'bc1ptest000000000000000000000000000000000000000000000000000000000'

function mkCommitChange(txid: string, vout: number): InscribeHistoryRecord {
  return {
    outpoint: `${txid}:${vout}`,
    txid,
    vout,
    kind: 'commit-change',
    createdAt: Date.now(),
    address: ADDR,
  }
}

function mkRevealOutput(txid: string, vout: number): InscribeHistoryRecord {
  return {
    outpoint: `${txid}:${vout}`,
    txid,
    vout,
    kind: 'reveal-output',
    createdAt: Date.now(),
    address: ADDR,
  }
}

describe('inscribe-history (Layer 1 cursed-fix 黑名单)', () => {
  beforeEach(async () => {
    await clearInscribeHistory()
  })

  it('空表读 outpoint set 返回空 Set (不抛错)', async () => {
    const s = await loadInscribeHistoryOutpoints()
    expect(s.size).toBe(0)
  })

  it('单条 commit-change 写入 + 读出', async () => {
    await addInscribeHistoryBatch([mkCommitChange(TXID_A, 1)])
    const s = await loadInscribeHistoryOutpoints()
    expect(s.size).toBe(1)
    expect(s.has(`${TXID_A}:1`)).toBe(true)
  })

  it('批量写入: commit-change + reveal-output 一次性 + 原子', async () => {
    // 模拟 selfHostInscribe 成功后写入: 1 个 commit 找零 + 1 个 reveal 输出 (postage)
    await addInscribeHistoryBatch([
      mkCommitChange(TXID_A, 1),  // commit tx 找零 vout=1
      mkRevealOutput(TXID_B, 0),  // reveal tx postage vout=0
    ])
    const s = await loadInscribeHistoryOutpoints()
    expect(s.size).toBe(2)
    expect(s.has(`${TXID_A}:1`)).toBe(true)
    expect(s.has(`${TXID_B}:0`)).toBe(true)
  })

  it('相同 outpoint 重复写入: put 覆盖, set 仍唯一', async () => {
    // 防御性: 多次成功 inscribe 不应该产生 outpoint 冲突,
    // 但模拟意外重写时 (例如 worker 重试) 也不该把 set 撑大.
    await addInscribeHistoryBatch([mkCommitChange(TXID_A, 0)])
    await addInscribeHistoryBatch([mkCommitChange(TXID_A, 0)])
    const s = await loadInscribeHistoryOutpoints()
    expect(s.size).toBe(1)
  })

  it('多次独立 inscribe 累积: 第 1/2/3 次的 commit-change + reveal 都在表里', async () => {
    // 模拟用户那 5 笔的场景: 每次成功后都累加.
    await addInscribeHistoryBatch([
      mkCommitChange(TXID_A, 1),
      mkRevealOutput(TXID_A, 0),
    ])
    await addInscribeHistoryBatch([
      mkCommitChange(TXID_B, 1),
      mkRevealOutput(TXID_B, 0),
    ])
    await addInscribeHistoryBatch([
      mkCommitChange(TXID_C, 2),
      mkRevealOutput(TXID_C, 0),
    ])
    const s = await loadInscribeHistoryOutpoints()
    expect(s.size).toBe(6)
    expect(s.has(`${TXID_A}:1`)).toBe(true)
    expect(s.has(`${TXID_A}:0`)).toBe(true)
    expect(s.has(`${TXID_B}:1`)).toBe(true)
    expect(s.has(`${TXID_B}:0`)).toBe(true)
    expect(s.has(`${TXID_C}:2`)).toBe(true)
    expect(s.has(`${TXID_C}:0`)).toBe(true)
  })

  it('loadInscribeHistoryAll 返回完整 record 含 kind / address / createdAt', async () => {
    const rec = mkCommitChange(TXID_A, 1)
    await addInscribeHistoryBatch([rec])
    const all = await loadInscribeHistoryAll()
    expect(all.length).toBe(1)
    expect(all[0].txid).toBe(TXID_A)
    expect(all[0].vout).toBe(1)
    expect(all[0].kind).toBe('commit-change')
    expect(all[0].address).toBe(ADDR)
  })

  it('clearInscribeHistory 清表后读为空', async () => {
    await addInscribeHistoryBatch([
      mkCommitChange(TXID_A, 1),
      mkRevealOutput(TXID_B, 0),
    ])
    expect((await loadInscribeHistoryOutpoints()).size).toBe(2)
    await clearInscribeHistory()
    expect((await loadInscribeHistoryOutpoints()).size).toBe(0)
  })

  it('空 batch 写入是 no-op (不抛错)', async () => {
    await addInscribeHistoryBatch([])
    expect((await loadInscribeHistoryOutpoints()).size).toBe(0)
  })
})

describe('cursed-fix 集成场景: utxo filter 用 inscribe-history 作黑名单', () => {
  // 这一组验证: filter 算法本身正确 (与 fetchUtxosClassified 里的算法对齐).
  // 不直接调 worker 的内部 fn (依赖太重), 只验 set-based filter 的核心逻辑.

  beforeEach(async () => {
    await clearInscribeHistory()
  })

  function filterUtxos(
    utxos: Array<{ txid: string; vout: number; satoshis: number }>,
    blacklist: Set<string>,
  ): {
    btc: typeof utxos
    asset: typeof utxos
  } {
    const btc: typeof utxos = []
    const asset: typeof utxos = []
    for (const u of utxos) {
      if (blacklist.has(`${u.txid}:${u.vout}`)) {
        asset.push(u)  // 黑名单 -> 不能作 btcUtxos
      } else {
        btc.push(u)
      }
    }
    return { btc, asset }
  }

  it('上次 inscribe 的 commit 找零自动从 btcUtxos 中剔除', async () => {
    // 场景: 用户已成功 inscribe 1 次, IndexedDB 里有 commit-change + reveal-output 2 条
    await addInscribeHistoryBatch([
      mkCommitChange(TXID_A, 1),  // 上次 inscribe 的 commit tx, vout=1 是找零回主地址
      mkRevealOutput(TXID_A, 0),  // 上次 inscribe 的 reveal tx
    ])

    const blacklist = await loadInscribeHistoryOutpoints()

    // 模拟 indexer 返回的 UTXOs: 一个 clean 1 BTC, 加上面那个污染 commit-change
    const utxos = [
      { txid: 'clean1234'.padEnd(64, '0'), vout: 0, satoshis: 100_000_000 }, // clean 1 BTC
      { txid: TXID_A, vout: 1, satoshis: 90_000 },                            // 污染 commit 找零
    ]

    const { btc, asset } = filterUtxos(utxos, blacklist)
    expect(btc.length).toBe(1)
    expect(btc[0].txid).not.toBe(TXID_A)  // 第一次 inscribe 留下的 commit 找零被剔除
    expect(asset.length).toBe(1)
    expect(asset[0].txid).toBe(TXID_A)
  })

  it('5 笔历史 inscribe 后, 仅剩干净的新 UTXO 可作 commit input', async () => {
    // 累加 5 次 inscribe 的产出 (commit-change + reveal-output 各 5)
    const fives = ['11', '22', '33', '44', '55'].map(p => p.repeat(32))
    for (const tx of fives) {
      await addInscribeHistoryBatch([
        mkCommitChange(tx, 1),
        mkRevealOutput(tx, 0),
      ])
    }
    const blacklist = await loadInscribeHistoryOutpoints()
    expect(blacklist.size).toBe(10)

    // 假设 indexer 返回这 5 笔的 commit-change + 1 个新 clean UTXO
    const utxos = [
      ...fives.map(tx => ({ txid: tx, vout: 1, satoshis: 80_000 })),  // 5 个污染
      { txid: 'fresh000000'.padEnd(64, '0'), vout: 0, satoshis: 100_000 }, // 新 clean
    ]
    const { btc, asset } = filterUtxos(utxos, blacklist)
    expect(btc.length).toBe(1)
    expect(btc[0].txid.startsWith('fresh')).toBe(true)
    expect(asset.length).toBe(5)
  })
})

describe('dust 兜底阈值 (COMMIT_INPUT_DUST_THRESHOLD)', () => {
  // 这个常量定义在 wallet.worker.ts 内部 (非导出), 但行为是: commit input < 5000 sats 被拒.
  // 我们在这里写算法层面的等价测试 — 算法本身就是 `utxos.filter(u => u.satoshis >= 5000)`,
  // 这是兜底, 防止 IndexedDB 黑名单漏写.
  const DUST = 5000

  it('< 5000 sats 一律拒绝作 commit input', () => {
    const utxos = [
      { txid: 'a'.repeat(64), vout: 0, satoshis: 546 },   // dust inscription UTXO
      { txid: 'b'.repeat(64), vout: 0, satoshis: 1000 },
      { txid: 'c'.repeat(64), vout: 0, satoshis: 4999 },
      { txid: 'd'.repeat(64), vout: 0, satoshis: 5000 },  // 边界, 通过
      { txid: 'e'.repeat(64), vout: 0, satoshis: 10000 },
      { txid: 'f'.repeat(64), vout: 0, satoshis: 100_000_000 },
    ]
    const passed = utxos.filter(u => u.satoshis >= DUST)
    expect(passed.length).toBe(3)
    expect(passed[0].satoshis).toBe(5000)
    expect(passed[1].satoshis).toBe(10000)
    expect(passed[2].satoshis).toBe(100_000_000)
  })

  it('边界值 5000 sats 通过 (>=, 非 >)', () => {
    const utxo = { txid: 'a'.repeat(64), vout: 0, satoshis: 5000 }
    expect(utxo.satoshis >= DUST).toBe(true)
  })

  it('典型 BRC-20 transfer 后 dust 残留 (postage 546) 被兜底拒绝', () => {
    // 即使 IndexedDB 黑名单忘加, dust 阈值仍兜得住典型 inscription postage UTXO
    const inscriptionPostage = { txid: 'a'.repeat(64), vout: 0, satoshis: 546 }
    expect(inscriptionPostage.satoshis >= DUST).toBe(false)
  })
})
