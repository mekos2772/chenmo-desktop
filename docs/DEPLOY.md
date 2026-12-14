# GitHub Pages 发布说明

本仓库的线上演示由 `gh-pages` 分支提供，地址：

<https://mekos2772.github.io/chenmo-desktop/>

## 本地构建

```bash
pnpm install
pnpm build
```

`pnpm build` 只校验运行所需资源，适合在公开仓库中使用。若本地保留了 `artifacts/xp-authentic-assets` 与原始素材，可执行：

```bash
pnpm build:full
```

以同时核验原始素材的哈希与尺寸。

## 发布到 Pages

1. 生成 `dist/`。
2. 将 `dist/` 内容发布到 `gh-pages` 分支根目录。
3. 在仓库 Settings → Pages 中选择 `gh-pages` 分支的 `/ (root)`。
4. 等待 Pages 构建完成，访问上面的地址。

`dist/` 与 `artifacts/` 不进入 `main` 分支；视频和离线包由维护者保存在本地并上传 NAS，不随仓库发布。
