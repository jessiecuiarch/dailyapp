# 有常 · 离线版

「有常」的离线手机版：一个单文件网页应用（PWA），数据只存在手机浏览器里，不需要 Claude，也不需要联网。第一次打开后会缓存到手机上，之后没网也能用。

## 功能

- 今天：快速记录、三餐
- 旅行：行程、酒店、航班、花费（自动折算瑞士法郎）
- 读书：书单、阅读记录、笔记
- 记账
- 导入 / 导出：数据以 JSON 文件导入和备份

## 目录

| 路径 | 内容 |
|---|---|
| `docs/` | 构建好的网页，GitHub Pages 从这里发布 |
| `src/` | 源码：`app.js`、`app.css`、`trip_base.css`、`index.tpl.html`、`sw.js`、`manifest.webmanifest` |
| `build.py` | 把 `src/` 合并成 `docs/index.html`，并更新 `docs/sw.js` 的缓存版本号 |

## 修改后重新构建

```bash
python3 build.py
```

## 个人数据

仓库里只有程序，没有个人数据。行程、订单号、读书笔记等都通过 app 里的「导入」功能放进手机，不要提交到这个仓库。`.gitignore` 已经排除了 `*.json` 和 `seed/`。
