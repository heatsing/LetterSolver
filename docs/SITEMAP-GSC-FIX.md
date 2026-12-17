# Letter Solver 站点地图与收录核验

## 构建与发布

在仓库根目录使用 Node 24，依次执行 `npm ci`、`npm test` 和 `npm run build`。Netlify 发布 `dist`。

- `/sitemap.xml` 是完整网址集，来源是本次实际生成、允许索引且声明自身规范网址的页面。它也是 robots.txt 中的地址。
- `/sitemap-index.xml` 仅引用这份网址集。历史地址 `/sitemap-0.xml` 经一次 301 跳到 `/sitemap.xml`。
- 构建会检查标题、描述、规范网址、收录许可、站内链接可达性及地图与页面的一致性。404 页面和带 noindex 的页面不进入地图。

## 记录有依据的内容更新时间

`data/sitemap-history.json` 保存各路径的 UTC 发布日期和正文指纹。首批日期来自 2026-12-17 UTC 发布的词表、工具和目录改造（`8049e64` 至 `160550a`）。未核定更新日期的页面继续省略 lastmod。

正文、正文链接、标题或描述变化时，构建会忽略与当前页面不匹配的旧日期并输出提示。导航图片、样式、脚本打包文件名、页脚年份以及日常重新部署均不刷新日期。指纹只辅助发现变化，仍需确认改动对读者有实际意义。

发布实质更新时先构建并检查页面，将确认过的规范路径逐行写入临时文件，每条均以斜杠开头和结尾。使用实际发布日填写 YYYY-MM-DD。

```bash
node scripts/ensure-sitemap.mjs dist --record YYYY-MM-DD paths.txt
npm run check:seo
git diff -- data/sitemap-history.json
```

核对后将历史文件随代码提交。普通构建只读历史文件。外部数据或交互逻辑单独变化、页面正文未变化时，脚本保留原日期。不要用构建日期批量覆盖。

## 验收与观察

运行 `npm run preview` 后从另一个终端执行以下命令。正式站检查要使用和线上版本相同的本地构建。

```bash
npm run validate:sitemap -- http://localhost:4321 --dist dist
npm run validate:sitemap -- https://lettersolver.net --dist dist
```

校验器从指定域名分别读取索引与网址集，验证 HTTP 状态、XML 类型、规范地址、重复项和日期。传入 `--dist` 会逐条比对本地地址与日期，预览域名不会跳到正式站取数据。

在 [Google Search Console](https://search.google.com/search-console/sitemaps?resource_id=sc-domain%3Alettersolver.net) 关注上次读取日期、状态、已发现网页数。在网页索引报告中按站点地图筛选，将前后两次导出的精确 URL 配对，分别检查已收录、已抓取未收录、重定向及重复网址。对长期未更新的样本比较历史与实时检查中的规范网址。单次实时测试通过仅说明当次检测可访问，后续收录需要单独核对。
