import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useDisplayCurrencyStore = defineStore('displayCurrency', () => {
  // 当前选择的展示币种
  const selectedCurrency = ref('CNY')
  
  // 可用的币种选项 (36 个法币,  主流支持范围; example 按 1 USD ≈ 7.3 CNY 基准汇率估算)
  const currencyOptions = ref([
    // ===== 法币 — 主流 (高 crypto adoption 市场) =====
    { id: 'CNY', name: 'CNY', label: '人民币', icon: '¥', example: '¥9,843.00', description: '人民币显示，用于首页和资产估值', category: 'fiat' },
    { id: 'USD', name: 'USD', label: '美元', icon: '$', example: '$1,348.30', description: '美元显示，国际通用计价单位', category: 'fiat' },
    { id: 'EUR', name: 'EUR', label: '欧元', icon: '€', example: '€1,238.00', description: '欧元显示，欧洲通用货币', category: 'fiat' },
    { id: 'JPY', name: 'JPY', label: '日元', icon: '¥', example: '¥148,300', description: '日元显示，日本官方货币', category: 'fiat' },
    { id: 'GBP', name: 'GBP', label: '英镑', icon: '£', example: '£1,082.50', description: '英镑显示，英国官方货币', category: 'fiat' },
    { id: 'HKD', name: 'HKD', label: '港元', icon: 'HK$', example: 'HK$10,520', description: '港元显示，香港官方货币', category: 'fiat' },
    // ===== 法币 — 亚太 =====
    { id: 'KRW', name: 'KRW', label: '韩元', icon: '₩', example: '₩1,780,000', description: '韩元显示，韩国官方货币', category: 'fiat' },
    { id: 'SGD', name: 'SGD', label: '新加坡元', icon: 'S$', example: 'S$1,832.00', description: '新加坡元显示，新加坡官方货币', category: 'fiat' },
    { id: 'TWD', name: 'TWD', label: '新台币', icon: 'NT$', example: 'NT$41,518', description: '新台币显示，中国台湾地区官方货币', category: 'fiat' },
    { id: 'THB', name: 'THB', label: '泰铢', icon: '฿', example: '฿47,190', description: '泰铢显示，泰国官方货币', category: 'fiat' },
    { id: 'IDR', name: 'IDR', label: '印尼盾', icon: 'Rp', example: 'Rp21,300,000', description: '印尼盾显示，印度尼西亚官方货币', category: 'fiat' },
    { id: 'VND', name: 'VND', label: '越南盾', icon: '₫', example: '₫33,700,000', description: '越南盾显示，越南官方货币', category: 'fiat' },
    { id: 'PHP', name: 'PHP', label: '菲律宾比索', icon: '₱', example: '₱75,488', description: '菲律宾比索显示，菲律宾官方货币', category: 'fiat' },
    { id: 'MYR', name: 'MYR', label: '马来西亚林吉特', icon: 'RM', example: 'RM6,337', description: '林吉特显示，马来西亚官方货币', category: 'fiat' },
    { id: 'INR', name: 'INR', label: '印度卢比', icon: '₹', example: '₹112,400', description: '印度卢比显示，印度官方货币', category: 'fiat' },
    { id: 'PKR', name: 'PKR', label: '巴基斯坦卢比', icon: '₨', example: '₨376,000', description: '巴基斯坦卢比显示，巴基斯坦官方货币', category: 'fiat' },
    { id: 'BDT', name: 'BDT', label: '孟加拉塔卡', icon: '৳', example: '৳162,000', description: '塔卡显示，孟加拉国官方货币', category: 'fiat' },
    { id: 'KZT', name: 'KZT', label: '哈萨克坚戈', icon: '₸', example: '₸668,000', description: '坚戈显示，哈萨克斯坦官方货币', category: 'fiat' },
    // ===== 法币 — 美洲 =====
    { id: 'CAD', name: 'CAD', label: '加元', icon: 'C$', example: 'C$1,842.00', description: '加元显示，加拿大官方货币', category: 'fiat' },
    { id: 'BRL', name: 'BRL', label: '巴西雷亚尔', icon: 'R$', example: 'R$7,818', description: '雷亚尔显示，巴西官方货币', category: 'fiat' },
    { id: 'MXN', name: 'MXN', label: '墨西哥比索', icon: 'Mex$', example: 'Mex$22,916', description: '墨西哥比索显示，墨西哥官方货币', category: 'fiat' },
    { id: 'ARS', name: 'ARS', label: '阿根廷比索', icon: 'AR$', example: 'AR$1,280,600', description: '阿根廷比索显示，阿根廷官方货币', category: 'fiat' },
    // ===== 法币 — 欧洲 (非欧元区) =====
    { id: 'CHF', name: 'CHF', label: '瑞士法郎', icon: 'Fr', example: 'Fr1,198.00', description: '瑞士法郎显示，瑞士官方货币', category: 'fiat' },
    { id: 'SEK', name: 'SEK', label: '瑞典克朗', icon: 'kr', example: 'kr14,157', description: '克朗显示，瑞典官方货币', category: 'fiat' },
    { id: 'NOK', name: 'NOK', label: '挪威克朗', icon: 'Nkr', example: 'Nkr14,292', description: '克朗显示，挪威官方货币', category: 'fiat' },
    { id: 'DKK', name: 'DKK', label: '丹麦克朗', icon: 'Dkr', example: 'Dkr9,168', description: '克朗显示，丹麦官方货币', category: 'fiat' },
    { id: 'PLN', name: 'PLN', label: '波兰兹罗提', icon: 'zł', example: 'zł5,393', description: '兹罗提显示，波兰官方货币', category: 'fiat' },
    { id: 'CZK', name: 'CZK', label: '捷克克朗', icon: 'Kč', example: 'Kč31,680', description: '克朗显示，捷克官方货币', category: 'fiat' },
    { id: 'HUF', name: 'HUF', label: '匈牙利福林', icon: 'Ft', example: 'Ft505,613', description: '福林显示，匈牙利官方货币', category: 'fiat' },
    { id: 'RUB', name: 'RUB', label: '俄罗斯卢布', icon: '₽', example: '₽121,347', description: '卢布显示，俄罗斯官方货币', category: 'fiat' },
    { id: 'UAH', name: 'UAH', label: '乌克兰格里夫纳', icon: '₴', example: '₴55,280', description: '格里夫纳显示，乌克兰官方货币', category: 'fiat' },
    // ===== 法币 — 中东 / 非洲 =====
    { id: 'TRY', name: 'TRY', label: '土耳其里拉', icon: '₺', example: '₺44,484', description: '里拉显示，土耳其官方货币', category: 'fiat' },
    { id: 'AED', name: 'AED', label: '阿联酋迪拉姆', icon: 'AED', example: 'AED 4,948', description: '迪拉姆显示，阿联酋官方货币', category: 'fiat' },
    { id: 'SAR', name: 'SAR', label: '沙特里亚尔', icon: '﷼', example: '﷼5,056', description: '里亚尔显示，沙特阿拉伯官方货币', category: 'fiat' },
    { id: 'ILS', name: 'ILS', label: '以色列谢克尔', icon: '₪', example: '₪4,989', description: '谢克尔显示，以色列官方货币', category: 'fiat' },
    { id: 'ZAR', name: 'ZAR', label: '南非兰特', icon: 'R', example: 'R24,944', description: '兰特显示，南非官方货币', category: 'fiat' },
    { id: 'NGN', name: 'NGN', label: '尼日利亚奈拉', icon: '₦', example: '₦2,089,400', description: '奈拉显示，尼日利亚官方货币', category: 'fiat' },
    { id: 'EGP', name: 'EGP', label: '埃及镑', icon: 'E£', example: 'E£40,449', description: '埃及镑显示，埃及官方货币', category: 'fiat' },
    // ===== 法币 — 大洋洲 =====
    { id: 'AUD', name: 'AUD', label: '澳元', icon: 'A$', example: 'A$2,048.00', description: '澳元显示，澳大利亚官方货币', category: 'fiat' },
    { id: 'NZD', name: 'NZD', label: '新西兰元', icon: 'NZ$', example: 'NZ$2,211', description: '新西兰元显示，新西兰官方货币', category: 'fiat' },
    // ===== 原生币种 =====
    { id: 'SATS', name: 'SATS', label: 'SATS', icon: 'S', example: '4,850,000 SATS', description: '聪 (Satoshis)，1 BTC = 100M SATS', category: 'native' },
    { id: 'BTC', name: 'BTC', label: 'BTC', icon: '₿', example: '0.0485 BTC', description: '比特币，交易和结算的最终单位', category: 'native' }
  ])
  
  // : 命名空间统一 dex_ 前缀, 避免与第三方库 key 冲突
  const STORAGE_KEY = 'dex_display_currency'

  // 设置币种
  const setCurrency = (currency: string) => {
    selectedCurrency.value = currency
    try {
      localStorage.setItem(STORAGE_KEY, currency)
    } catch (error) {
      console.error('Failed to save currency to localStorage:', error)
    }
  }
  
  // 从localStorage初始化
  const initFromStorage = () => {
    try {
      let savedCurrency = localStorage.getItem(STORAGE_KEY)
      // 旧 key 迁移 (一次性): 老版本用 'displayCurrency' 无前缀
      if (!savedCurrency) {
        const legacy = localStorage.getItem('displayCurrency')
        if (legacy) {
          savedCurrency = legacy
          try {
            localStorage.setItem(STORAGE_KEY, legacy)
            localStorage.removeItem('displayCurrency')
          } catch { /* 静默 */ }
        }
      }
      if (savedCurrency) {
        selectedCurrency.value = savedCurrency
      }
    } catch (error) {
      console.error('Failed to load currency from localStorage:', error)
    }
  }
  
  // 获取当前币种信息
  const getCurrencyInfo = () => {
    return currencyOptions.value.find(option => option.id === selectedCurrency.value) || currencyOptions.value[0]
  }
  
  return {
    selectedCurrency,
    currencyOptions,
    setCurrency,
    initFromStorage,
    getCurrencyInfo
  }
})