# DEX · UI Demo (前端交互展示)

A **front-end UI demo** of a Bitcoin-native asset exchange / wallet interface, built
with Vue 3 + Vite. It exists to showcase the **UI / interaction design** only.

一套基于 Vue 3 + Vite 的**纯前端 UI 交互展示**(交易所 / 钱包界面)。仅用于展示**界面与交互设计**。

---

## ⚠️ 这是什么 / 不是什么 · What this is (and is NOT)

**这是 / This IS:**
- 一个**界面展示 demo**:页面、组件、交互、行情图表的样子。
- 数据**全部为本地 mock(假数据)**,纯前端渲染。

**这不是 / This is NOT:**
- ❌ 不是可运营的交易所或钱包 —— **无法连接任何真实后端**(已锁定为 mock-only)。
- ❌ **不生成、不导入、不保管真实私钥/助记词**,**不对任何真实交易签名**(加密核心已移除,显示的全是假地址/假余额/假签名)。
- ❌ **不含**撮合引擎、资金结算、法币入金、P2P/OTC、商户收款、推荐返佣等任何资金或金融业务功能。
- ❌ 不能、也不应被部署为生产环境的交易所 / 钱包服务。

> 简言之:**这是一个"长得像交易所"的前端外壳,但里面没有任何真实的钱包、交易或后端能力。**

## 法律与合规 · Legal note

虚拟货币相关业务活动在中国大陆等法域受严格监管或禁止。本项目**仅为前端 UI 学习与交流**,
不提供任何金融服务,不构成投资或法律建议。**禁止**将其用于任何违法用途。详见
[DISCLAIMER.md](DISCLAIMER.md)。

如认为本项目侵犯你的权益,或发现有人滥用,请提 Issue 联系,作者将及时处理 / 下架。

## 本地运行 · Quick start

```bash
npm install
npm run dev      # http://localhost:3000 —— 全部走内置 mock 数据
```

无需、也不支持配置任何后端;`.env.example` 中的变量均已留空并锁定。

## License

[MIT](LICENSE) —— 你可以自由学习、复制、修改本前端代码。请注意上述声明:
本仓库**不是**可部署的交易所/钱包,使用者需对自己的任何二次开发与部署后果**自行负责**。
