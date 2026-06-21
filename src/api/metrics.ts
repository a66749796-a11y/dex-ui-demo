// metrics.ts — 监控指标前端展示 (演示)
//
// 用法:
//   const text = await fetchMetricsRaw()
//   const samples = parseMetrics(text)
//   const httpReqs = samples.filter(s => s.name === 'http_requests_total')

const API = '' // [SAFETY-SCRUBBED] 占位,不再用于真实请求

export interface MetricSample {
  name: string
  value: number
  labels: Record<string, string>
}

/** [SAFETY-SCRUBBED] 纯 UI 展示版:不连任何真实指标端点,直接抛错,
 *  调用方(UI)自行 catch 兜底空数据。保留导出签名与下方纯解析 helper。*/
export async function fetchMetricsRaw(): Promise<string> {
  void API
  throw new Error('[demo] metrics endpoint disabled: UI-only showcase, no real network requests')
}

/** 解析文本指标格式每行 → MetricSample[]
 *  支持: `name{k="v",k2="v2"} 123.45` 和 `name 123.45`
 *  跳过: # HELP / # TYPE / 空行 / 解析失败行
 */
export function parseMetrics(text: string): MetricSample[] {
  const out: MetricSample[] = []
  const lines = text.split('\n')
  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue

    // 切 name + labels + value
    // 格式: name{labels} value 或 name value
    const braceStart = line.indexOf('{')
    let name = ''
    let labelsStr = ''
    let rest = ''
    if (braceStart >= 0) {
      const braceEnd = line.indexOf('}', braceStart)
      if (braceEnd < 0) continue
      name = line.slice(0, braceStart).trim()
      labelsStr = line.slice(braceStart + 1, braceEnd)
      rest = line.slice(braceEnd + 1).trim()
    } else {
      const sp = line.indexOf(' ')
      if (sp < 0) continue
      name = line.slice(0, sp).trim()
      rest = line.slice(sp + 1).trim()
    }
    if (!name) continue

    // value = rest 第一个 token (truncate timestamp 等)
    const valueToken = rest.split(/\s+/)[0]
    const value = Number(valueToken)
    if (!Number.isFinite(value)) continue

    // 解析 labels: k="v",k2="v2"
    const labels: Record<string, string> = {}
    if (labelsStr) {
      // 简化 split (假设 label value 不含 unescaped ")
      const parts = labelsStr.split(',')
      for (const p of parts) {
        const eq = p.indexOf('=')
        if (eq < 0) continue
        const k = p.slice(0, eq).trim()
        let v = p.slice(eq + 1).trim()
        if (v.startsWith('"') && v.endsWith('"')) {
          v = v.slice(1, -1)
        }
        labels[k] = v
      }
    }

    out.push({ name, value, labels })
  }
  return out
}

/** 聚合: 按 name 求和 (跨所有 label 维度) */
export function sumByName(samples: MetricSample[], name: string): number {
  return samples
    .filter(s => s.name === name)
    .reduce((acc, s) => acc + s.value, 0)
}

/** 取第一个 sample (无 label / 单值 metric) */
export function firstValue(samples: MetricSample[], name: string): number | null {
  const s = samples.find(x => x.name === name)
  return s ? s.value : null
}
