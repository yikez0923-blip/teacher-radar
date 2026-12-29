# Teacher Radar · 教招手记

[访问网站](https://yikez0923-blip.github.io/teacher-radar/) · [更新与发布记录](https://github.com/yikez0923-blip/teacher-radar/actions) · [提醒](https://github.com/yikez0923-blip/teacher-radar/issues)

面向 2028 届学科教学（语文）硕士，跟踪郑州、南京、无锡、天津、苏州及区县。高中优先，兼顾初中、小学。可按地区、学段、毕业届别、资格、报名状态和编制筛选，查看日历、原文、岗位表和笔面试条件，并导出 CSV。

## 如何阅读

- “2028 届可关注”提供初筛，资格以原公告、岗位表、补充公告和招聘单位解释为准。“历史参考”保留其他批次、已取消及已明确不符的岗位。
- “公告追踪”展示自动抓取的官方公告，含补充、更正、延期、核减。支持文本、地区、届别、学段筛选。自动提取的原文片段均待核实，涉及多人、多校或多专业时请逐行查表。空值不代表不限。待核实公告不计入岗位人数，核实后才加入岗位看板。
- 收藏与个人录入保存在当前浏览器。更换设备或清理浏览器前，请点“本机备份”下载 JSON，换设备后导入。个人数据不自动上传。原始附件从官网打开，天津两批另提供筛选后的语文岗位 CSV。
- 网站时间为北京时间。最近成功更新表示至少三个城市和至少五分之一的入口可读且通过校验，旁边显示实际读取数。点击公告追踪可看缺失来源。遇到证书错误、访问限制、仅有图片或动态加载时可能漏报。只扫描配置入口当前展示的链接，不保证收录全部招聘。

## 维护和发布

| 路径 | 内容 |
|---|---|
| `src/`、`assets/` | React 看板、报名日历、收藏及本机备份、样式和插图 |
| `data/jobs.json` | 人工整理的岗位，含历史记录和待确认的明确标注 |
| `data/sources.json` | 五城官方检索入口，按城市与区县维护 |
| `data/notices.json` | 自动收录的公告、原文链接、日期、条件与附件摘录 |
| `data/status.json` | 最近成功时间、读取数量和暂不可读的栏目 |
| `scripts/collect.py` | 仅访问政府 HTTPS 页面，提取网页与部分 PDF、XLS、XLSX 内容 |
| `.github/workflows/pages.yml` | 每日检查、校验、提交、发布和失败提醒 |

GitHub Actions 在北京时间每天 12:15（UTC 04:15）计划执行，也可在 Actions 选择“教招手记 · 检索与发布”并点击 Run workflow 手动运行。GitHub 的队列可能延迟。普通 main 推送仅测试与发布，定时及手动运行还会扫描来源。通过校验后，机器人只提交公告和状态文件，随后在同一次运行中发布 Pages。大面积失败时停止更新，保留已发布版本。部分来源异常会记录在站内和 Issues。自动初筛匹配 2028 届或明确不限届别的语文线索时会新建 Issue，注意核对毕业时间和教资取得期限。提醒送达取决于 GitHub 通知设置。

项目不需要付费服务或个人 API 密钥。依赖 Node.js 24、Python 3.12。建议在独立虚拟环境执行以下命令。

```sh
npm ci
python -m pip install -r requirements.txt
python -m unittest discover -s test
npm run check
python -m http.server 4173 --bind 127.0.0.1 --directory dist
```

主动采集时运行 `python scripts/collect.py`，检查差异并再次执行测试与构建。不要提交原始资料、环境变量或个人备份。生产站版本见 [version.json](https://yikez0923-blip.github.io/teacher-radar/version.json)。回退时对目标提交执行 `git revert <提交号>`，核对历史数据仍完整，复测后推送 main。
