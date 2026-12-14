# Windows XP 经典蓝天绿坡壁纸（Bliss 风格）来源与校验记录

- **assetId（预期）**：`xp-wallpaper-bliss`（待主代理合入 `assets/manifest.json`）
- **licenseStatus**：`"project-original-pending-review"`
- **制作日期**：2026-12-11
- **生成方式**：通过项目既有文生图接口（`/v1/images/generations`）单次生成原始 PNG 母图，未经过二次编辑或拼贴；凭据仅在进程内存中从本地配置解析，未在脚本输出或文档中记录任何凭据、请求头、远端 URL 或响应原文。

## 产物与校验信息

| 文件 | 用途 | 格式 / 色彩 | 实际尺寸 | 画幅比 | 体积（字节） | SHA-256 |
|---|---|---|---:|---:|---:|---|
| [bliss-source.png](assets/source/themes/xp/bliss-source.png) | 无损母图 | PNG / RGB | 1536×1024 | 3:2 | 2,737,138 | `888e35056dc721f428053f0c5116a85888d88fe77efa1d4b24c723313b87970f` |
| [bliss.jpg](public/assets/themes/xp/wallpapers/bliss.jpg) | 运行时壁纸 | JPEG / RGB | 1024×768 | 4:3 | 282,643 | `dac765f2c4377eb04f2fa7daaef0b33685632865a1fb2a01e13dd268a0427ad3` |

## 生成参数与输入指纹

- **生成脚本**：[generate-bliss.mjs](scripts/photo-production/generate-bliss.mjs)（SHA-256：`cff72f54e0f20ebd5d7ab14f5e686697222435ba22ace8f8038774405f6bb06c`）
- **请求次数**：1 次（上限 2 次，第 1 次即返回 HTTP 200 并产出 1536×1024 PNG 母图）
- **模型与参数**：`model="gpt-image-2.6-sunburst"`、`size="1536x1024"`、`quality="medium"`、`output_format="png"`、`n=1`
- **交付方式**：base64 PNG（IHDR 实测 1536×1024，RGB，无附加元数据块）
- **Prompt SHA-256**：`47a3ea8590b02556403e99aef602b682d07c3054e8c21120a4522485b9c600cd`

## 裁切与单次导出工艺

- **处理工具**：本机 Pillow `12.3.0`（Python 3.12）
- **裁切与缩放**：从 1536×1024 母图严格按居中 4:3 浮点裁切框 `box=(85.3333, 0.0, 1450.6667, 1024.0)`（等比无拉伸，精确 0.75× 缩放）使用 `Image.Resampling.LANCZOS` 一次性缩放至 1024×768。
- **JPEG 编码**：单次直接导出，参数 `quality=92, subsampling=0 (4:4:4), optimize=True, progressive=False`，无 EXIF/ICC 冗余数据，无二次 JPEG 重压缩。

## 技术与视觉实查结论

- **解码校验**：PNG 母图与 JPEG 运行图均通过 Pillow `Image.verify()` 与完整打开检查，像素尺寸与色彩模式准确。
- **母图与成图目检**：两张图片均已通过 `read_image` 实际目检：
  - 下半部分为阳光明媚、左侧微隆并向右平滑舒展的翠绿草坡，前景草叶纹理清晰真实，坡面光影过渡柔和自然，远景右侧保留低缓起伏的远山轮廓；
  - 上半部分为通透清澈的蔚蓝晴空，自然点缀蓬松纯白积云与细腻卷云，色彩鲜亮干净，高度还原 2000 年代初 Windows XP Bliss 壁纸氛围；
  - 居中 4:3 裁切完整保留主坡面弧线、主积云与右侧远山，无人物、建筑、电线杆、遮挡树木、文字、水印、超现实感或明显 JPEG 压缩伪影。
