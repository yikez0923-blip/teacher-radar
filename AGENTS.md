# Teacher Radar 维护约定

适用于本仓库所有目录。默认生产分支为 main，网站位于 https://yikez0923-blip.github.io/teacher-radar/ 。

1. 每次修改前先检查 git status 和 origin，确认仓库为 yikez0923-blip/teacher-radar。保护未提交的用户修改，执行 git fetch origin 和 git pull --ff-only origin main，若有分叉先核实差异，不得强推。
2. 保留已有页面设计、功能和历史岗位。人工岗位、自动公告、采集状态和入口配置分开保存。年月与资格只采用官方依据，待核实条目须标明。不得因公告过期或网络失败删除记录。不要上传个人收藏、录入、账号、令牌、原始附件、缓存或私有后端数据。
3. 代码改动后运行 npm ci、python -m pip install -r requirements.txt、python -m unittest discover -s test、npm run check。采集调整还需复跑采集并验证去重、失败保护和公告原文。在电脑、手机和平板宽度检查筛选、详情、报名日历、收藏、备份与导出。构建必须兼容 /teacher-radar/ 子路径。
4. 测试通过后复核 git diff，按文件 git add，检查 git diff --cached 和敏感信息。自动 git commit，使用说明实际改动的中文提交信息，随后 git push origin main。若本机认证不可用，可通过授权的 GitHub 连接按原父提交和相同文件树提交，随后同步本地，禁止覆盖远端新提交。
5. 检查本次提交对应的 GitHub Actions 状态，等待部署完成并访问正式首页和 version.json 核实版本、改动和数据。在交付中说明测试、提交、发布和未解决问题。
6. 发布用户可见的功能变更时，在 data/releases.json 末尾追加简明中文说明。岗位及追踪公告更新由构建自动比较，请沿用同一岗位 id 和公告网址。保留完整 Git 历史。提交后重新构建，核对版本、更新公告批次和报名栏收录时间。只改采集状态时不应触发弹窗。
7. 如需回退，先同步再使用 git revert，确认数据完整，重新测试和推送。保留所有历史提交，避免重置共享分支。
