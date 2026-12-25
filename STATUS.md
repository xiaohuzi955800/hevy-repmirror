# RepMirror 状态（2026-12-22 开工）

方向：四家合并定版 RepMirror 计划对照（DeepSeek 卡关处方已有人做、Claude 今日改课也有人做，计划对照撞车最少）。lin 2026-12-22 13:48 确认开工。
截止：2027-01-16 23:59 PST（北京时间 2027-01-17 15:59），奖池 €11,000，主攻 Utility（€1,000，兼 Staff Favorite €2,500 / Community €1,500 自动参评）。
权限：只读 read-workout + read-routine（官方文档 2026-12-22 核实：authorize hevy.com/oauth/authorize、token hevy.com/api/token、access 1 小时、refresh 一次性轮换、redirect_uri 须与登记一致）。

## 已完成（2026-12-22）
- MVP 代码 ~/workspace/hevy-repmirror/：零依赖 Node，Vercel 静态+serverless 结构，本地 server.mjs 可跑。
- 对照引擎 lib/compare.js：template id 匹配+标题兜底、missed/partial/completed/added/extra-sets、完成率按计划组数封顶、最佳计划建议、计划体检、demo 数据。6 个单元测试全过。
- OAuth 全流程：login(state cookie)→callback(校验 state、服务端换 token)→加密 httpOnly cookie 会话(AES-256-GCM)→过期自动 refresh 并持久化轮换→logout。
- 前端英文三态兜底：完整对照 / 只有计划（体检不编完成率）/ 只有训练或全空（下一步+明确标注 SAMPLE DATA 的示例报告）；未连接默认展示示例报告。
- 本地冒烟：首页 200、/api/demo 正常（56%）、未配置登录跳 not_configured 提示。

## 卡点：占域名需 lin 点一次（顺序不能反）
Vercel 与 Cloudflare 连接器均未连接（2026-12-22 查 status=not_connected）。占免费域名必须 lin 本人授权连接，Muse 不能代登。
顺序：① lin 连接 Vercel（免费）→ ② Muse 部署拿到稳定域名（如 repmirror.vercel.app，被占则换名）→ ③ lin 在 Hevy 开发者门户建 OAuth 应用（只能建一个，名字 RepMirror、只勾 read-workout+read-routine、redirect 填 域名/api/auth/callback）→ ④ client id/secret 走安全入口进 Vercel 环境变量（绝不发聊天）→ ⑤ lin 用自己 Hevy 账号实测连接（他账号大概率无计划无训练，正好验空状态；再在 Hevy App 建 1 个 routine 并记 1 次训练验完整对照）。

## 给 lin 的步骤（主聊一件一件发，不要一次抛完）
第 1 件（手机或电脑）：打开 https://agent.meta.ai/connectors/connect/vercel 连接 Vercel（用邮箱 xiaohuzi955800@gmail.com 注册/登录，免费版，不绑卡不买域名）。连完回主聊一句。
第 2 件（等域名出来再发）：电脑打开 developers.hevy.com/apps 建应用，字段逐个带填并截图核对；secret 只走安全入口。

## 后续开发排期（每步配触发，见主聊）
- 域名+OAuth 通后：真实账号联调（字段名以真实响应为准修正 normalize）、截图 3 张（连接页/对照报告/证据+下次清单）、repo 公开、提交材料英文稿。
- 2027-01-10 前冻结功能，01-14 前提交（不压 01-16 截止）。
- 可选增强（有余力才做）：多次训练偏差趋势、分享图。砍：AI 建议、写回、社交。

## 2026-12-25 11:55 复查更新
- Vercel 连接器仍 not_connected（/opt/hatch/bin/vercel status 实查）。主聊同日 11:49 已定：Vercel 等平台国内手机号被拦，改走 Netlify 注册（app.netlify.com/signup，GitHub 登录），11:52 卡在 2 of 3 找不到 Next，主聊正在一步一步带；不再试 Vercel。
- 本次未重复发 Vercel 连接提醒（避免与主聊当前步骤冲突）。已配触发：hevy-deploy-recheck-1226，2026-12-26 11:55 复查 Netlify 进度；域名拿到后才建 Hevy OAuth 应用，顺序不变。
