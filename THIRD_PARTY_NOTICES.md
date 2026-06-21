# Third-Party Notices / 第三方代码署名

This project's own frontend source code (UI, pages, application logic) is
released by the project authors under the MIT License (see LICENSE). The
LICENSE applies only to that original source code. All third-party components
listed below remain under their own respective licenses, and their copyright
and license notices are retained as required.

本项目自研的前端源代码(UI、页面、应用逻辑)由项目作者以 MIT 许可开源(见
LICENSE),该许可仅覆盖此处自研源代码。下列所有第三方组件仍遵循其各自的许可,
其版权与许可声明依规保留。

## Bundled npm dependencies / 打包进 dist 的 npm 依赖

These packages are bundled into the production build (`dist`) and are
distributed under their respective licenses.

下列依赖会被打包进生产构建产物(`dist`),并以其各自的许可证分发。

| Package | License |
|---|---|
| klinecharts | Apache-2.0 |
| vue | MIT |
| pinia | MIT |
| vue-router | MIT |
| qrcode | MIT |
| qr-scanner | MIT |
| buffer | MIT |

### klinecharts (Apache-2.0) — NOTICE

klinecharts is licensed under the Apache License, Version 2.0. As required by
that license, the following attribution is retained:

```
Copyright (c) klinecharts contributors
Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0
```

A copy of the Apache-2.0 license text is available at the URL above and in the
`klinecharts` package distributed via npm.

This repository is a self-contained front-end UI demo. It does not vendor or
redistribute any third-party source trees beyond the npm dependencies listed
above (which are pulled at build time and are not committed to this repository).
