# 每日新闻发布

此栏目已获作者授权：每天北京时间 08:00 制作约五分钟的新闻，在聊天交付全文，同时发布到个人网站。不要再使用旧的“先审阅、不自动公开”流程。每期标题为 `YYYY年MM月DD号新闻`，日期按 Asia/Shanghai 计算。

网站读 `news/editions.json`。数据格式为 `{ "version": 1, "editions": [...] }`；每期结构以现有 JSON 为准。`publishedAt` 必须是实际发布时刻，补发不能伪装成早上 08:00 已发布。每条新闻带 `title`、`dateLabel`、`summary`、`why` 和 `sources`；每个来源为 `{ "title": "来源名", "url": "https://…" }`。正文用纯文本，分段用换行，不写 HTML。

同一天只有一期；修订时替换该日期条目，其他日期完整保留，按日期倒序。来源需核对事件日期与报道日期，优先原始发布者；旧闻明确标记背景选读，不编造尚未证实的事实。选题与阅读长度遵循每日任务的编辑规则。

## 交付步骤

1. 先制作并核实完整新闻，形成这一期 JSON；聊天全文与网站使用同一期内容。
2. 优先使用已连接的 GitHub 工具读取 `tangxiuzhi/personal-website` 的 `news/editions.json` 和当前 blob SHA，合并当期条目，再用 `update_file` 更新 `main`，提交消息 `Publish daily news: YYYY-MM-DD`。目录以当前 SHA 作并发保护，不能覆盖别的更新。首次获取内容可先查看最近 7 期以去重。
3. 若使用本地工作区及已有 GitHub CLI 授权，可从默认分支获取最新源码后运行：

```sh
node scripts/publish-news.mjs --dry-run < /tmp/edition.json
node scripts/publish-news.mjs < /tmp/edition.json
```

4. GitHub 接收提交不等于网站发布完成。等待该提交的 GitHub Pages 部署成功，再运行：

```sh
node scripts/publish-news.mjs --verify < /tmp/edition.json
```

或直接读取线上 `https://tangxiuzhi.com/news/editions.json`，核对当期完整条目与准备发布的 JSON 一致，并检查新闻页能显示当期内容。最终给出稳定链接 `https://tangxiuzhi.com/news/index.html?date=YYYY-MM-DD`。

如果 GitHub 授权或发布失败，仍在聊天交付全文，并明确写“网站未发布成功”及具体障碍。不要索取或把密码、PAT、后台 Cookie 写进定时任务、公开仓库或日志。此流程使用现有 GitHub 连接，与后台账号密码无关；不自动改网站访问权限，不触碰文章、游戏、工作台的数据或服务。
