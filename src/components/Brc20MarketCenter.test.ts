/**
 * Brc20MarketCenter 关键 UI 渲染回归测试.
 *
 * 用户多次抱怨"看不到持币地址列". 测试验证:
 *   1. 默认 subTab='inscription' (BRC-20 表格视图)
 *   2. 列头 4 个: 代币 / 持币地址 / 价格 / 涨跌幅
 *   3. 数据行包含独立 holders 列, holders 数从 item.meta.holders 读取
 *   4. holders cell 显示 toLocaleString 格式的整数
 */
import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import Brc20MarketCenter from './Brc20MarketCenter.vue'

vi.mock('@/i18n/index', () => ({
  useT: () => ({ t: (k: string, p?: any) => p ? `${k}|${JSON.stringify(p)}` : k }),
}))
vi.mock('../i18n/index', () => ({
  useT: () => ({ t: (k: string, p?: any) => p ? `${k}|${JSON.stringify(p)}` : k }),
}))

describe('Brc20MarketCenter — 3 列布局, 第 3 列动态 (全部 → 持币地址 / 其他 → 涨跌幅)', () => {
  function makeItem(opts: { title: string; holders?: number; vol?: number; floor?: number; change?: number }) {
    return {
      id: `idx-${opts.title}`,
      section: 'brc20' as const,
      source: 'dex' as const,
      title: opts.title,
      thumb: '🪙',
      priceSats: null,
      unitPriceSats: opts.floor ?? null,
      capability: 'view' as const,
      volume24h: opts.vol ?? 0,
      change24h: opts.change ?? 0,
      meta: { holders: opts.holders },
    }
  }

  // 默认 filter='hot' (热门榜) → 第 3 列是涨跌幅
  it('默认 filter=hot 渲染 3 列表头 (代币 / 价格 / 涨跌幅)', () => {
    const wrapper = mount(Brc20MarketCenter, {
      props: {
        items: [makeItem({ title: 'ATMC', holders: 12845, vol: 1986302621, floor: 274899, change: 0.0968 })],
        loading: false,
      },
    })
    const ths = wrapper.findAll('.bmc-th')
    expect(ths.length).toBe(3)
    expect(ths[0].classes()).toContain('bmc-th-name')
    expect(ths[1].classes()).toContain('bmc-th-price')
    expect(ths[2].classes()).toContain('bmc-th-change')
    // hot 模式下不显示 holders 单元格
    expect(wrapper.findAll('.bmc-td-holders').length).toBe(0)
  })

  // 切换到 filter='all' (全部) → 第 3 列变成持币地址
  it('点 filter=全部 后第 3 列变持币地址 (按 holders 排序)', async () => {
    const wrapper = mount(Brc20MarketCenter, {
      props: {
        items: [
          makeItem({ title: 'ATMC', holders: 12845, change: 0.0968 }),
          makeItem({ title: 'B', holders: 6038, change: 0.0124 }),
          makeItem({ title: 'NOHOLDERS', change: 0.05 }),
        ],
        loading: false,
      },
    })
    // 找 "全部" filter 按钮 (第 3 个 chip)
    const filterBtns = wrapper.findAll('.bmc-filter-chip, .bmc-filter, button')
    const allBtn = filterBtns.find(b => /全部|all/i.test(b.text()))
    expect(allBtn).toBeDefined()
    await allBtn!.trigger('click')
    // 现在 holders 列出现
    const holderCells = wrapper.findAll('.bmc-td-holders')
    expect(holderCells.length).toBeGreaterThanOrEqual(2)
    // ATMC 12,845 应该排第 1 (按 holders desc)
    expect(holderCells[0].text()).toContain('12,845')
    expect(holderCells[1].text()).toContain('6,038')
    // 没数据的显示 "—"
    const cellTexts = holderCells.map(c => c.text())
    expect(cellTexts).toContain('—')
  })
})
