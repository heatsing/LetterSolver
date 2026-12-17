# Sitemap 与 Google Search Console 检查

主站从仓库根目录构建并部署到 Netlify。当前 `robots.txt` 声明 `https://lettersolver.net/sitemap.xml`，该地址直接提供 XML；`sitemap-index.xml` 仍保留。

## 构建产物

在 Node.js 24 下执行 `npm run build`，依次生成词库、静态页面和站点地图，最后运行 `npm run check:seo`。

- `scripts/ensure-sitemap.mjs` 扫描渲染后的 HTML，排除标为 `noindex` 的空词表和组件演示页。它将规范网址写入 `dist/sitemap.xml`，并让 `dist/sitemap-index.xml` 直接指向该文件。
- `scripts/check-seo.mjs` 核对页面的规范网址、索引指令、静态内链、页面体积及两份 XML 的一致性。站点地图超过 50,000 个网址时，需要先实现分片。
- 首页和词长分类直接链接具体词表。单词按钮通过 `/unscramble/#letters=crane` 传递字母，旧的 `?q=crane` 仍可使用。

## Netlify 路径与响应头

根目录 `netlify.toml` 定义：

| 路径 | 预期行为 |
| --- | --- |
| `/sitemap.xml` | 200，`application/xml; charset=utf-8` |
| `/sitemap-index.xml` | 200，`application/xml; charset=utf-8` |
| `/sitemap-0.xml` | 301 到同站点 `/sitemap.xml` |
| `/sitemap-1.xml`、`/sitemap-2.xml` | 若构建生成这些文件，使用配置的 XML 响应头 |
| `/robots.txt` | 200，`text/plain; charset=utf-8` |

保留旧地址 `/sitemap-0.xml` 的 301 跳转。搜索爬虫和采集爬虫的规则见 `public/robots.txt` 及 `netlify/edge-functions/`。

## 验证步骤

在仓库根目录运行 `npm ci`、`npm run build`，确认 `dist` 内存在 sitemap 文件。运行 `npm run preview` 可查看本地静态产物，但 Netlify 的重定向和响应头需在部署后检查。

```bash
# 正式部署后检查；PowerShell 可将 curl 改为 curl.exe
curl -I https://lettersolver.net/sitemap.xml
curl -I https://lettersolver.net/sitemap-index.xml
curl -I https://lettersolver.net/sitemap-0.xml
curl -I https://lettersolver.net/robots.txt
npm run validate:sitemap -- https://lettersolver.net

# 本地预览地址以终端输出为准
npm run validate:sitemap -- http://localhost:4321
```

校验脚本默认地址是 `http://localhost:4321`，会请求该地址下的 `/sitemap-index.xml`，并跟随 index 中的分片 URL。它检查状态、index 的 XML Content-Type、XML 声明、URL 数量和 HTTPS URL 等基本条件。

注意：当前 index 中分片使用 `https://lettersolver.net/...` 绝对地址。因此对本地或 Netlify 预览地址运行脚本时，分片仍可能从正式域名读取；这不能作为预览部署全部 sitemap 产物都通过验证的证据。迁移时还应直接访问预览站点自己的 `/sitemap.xml` 并检查内容。

确认正式域名已经切换到 Netlify 后，在 [Google Search Console](https://search.google.com/search-console) 的「站点地图」中提交 `https://lettersolver.net/sitemap.xml` 或保留的 index，随后查看抓取状态。

## 排查无法抓取

- **404**：确认 Netlify 从仓库根目录构建、发布目录为 `dist`，且日志执行了 `ensure-sitemap.mjs`。
- **返回 HTML**：检查该地址是否错误落到首页、404 页面或旧部署；sitemap 应返回 XML 内容。
- **仍访问旧站**：确认域名绑定、DNS 与 HTTPS 状态，使用 Netlify 项目预览地址对照检查。
- **提交后尚未更新**：先通过正式 URL 检查实际响应，再查看 GSC 的抓取时间与错误信息。

静态站由 `src/pages/404.astro` 生成 `404.html`；部署后同时确认未知路径返回 HTTP 404。canonical 继续使用正式域名 `https://lettersolver.net`。
