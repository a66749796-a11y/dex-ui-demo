// [SAFETY-NEUTERED] 此文件原含真实加密逻辑,已改为纯展示假桩,不进行任何真实密钥/签名/广播操作。
// useBip39Suggest — BIP-39 词典联想 (助记词输入体验).
//
// 用法:
//   const { suggest, isValid } = useBip39Suggest()
//   suggest('aba', 6) → ['abandon']                 // 前缀匹配, 最多返 6 个
//   isValid('abandon') → true
//
// [SAFETY-NEUTERED] 原实现从 `bip39` 包 import 完整 2048 词词典。
//   为去除加密库依赖,这里改用一个内置的小型静态演示词表(非完整 BIP-39 词典),
//   仅供 UI 联想下拉展示,不参与任何真实助记词校验/派生。
//   suggest() 只读,不暴露任何 wallet state。

// 内置小型静态演示词表(FAKE / DEMO,非完整 BIP-39 2048 词)
const ENGLISH: string[] = [
  'abandon', 'ability', 'able', 'about', 'above', 'absent', 'absorb', 'abstract',
  'demo', 'example', 'sample', 'test', 'word', 'wallet', 'secure', 'phrase',
]
const ENGLISH_SET = new Set(ENGLISH)

export function useBip39Suggest() {
  /**
   * 按前缀返回联想词列表. 输入空字符串返 []. 不区分大小写, 内部 trim+lower.
   * @param prefix 用户当前输入
   * @param max    最多返回多少个(默认 6, 与助记词输入下拉一致)
   */
  function suggest(prefix: string, max = 6): string[] {
    const p = prefix.toLowerCase().trim()
    if (!p) return []
    const out: string[] = []
    for (const w of ENGLISH) {
      if (w.startsWith(p)) {
        out.push(w)
        if (out.length >= max) break
      }
    }
    return out
  }

  /** [SAFETY-NEUTERED] 判断单词是否在内置演示词表里(非真实 BIP-39 校验). */
  function isValid(word: string): boolean {
    return ENGLISH_SET.has(word.toLowerCase().trim())
  }

  /** [SAFETY-NEUTERED] 词表是否加载(演示桩恒为 true). */
  function isReady(): boolean {
    return ENGLISH.length > 0
  }

  return { suggest, isValid, isReady }
}
