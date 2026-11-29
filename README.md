# 象理 · 神经符号科学发现工作台

象理将科学问题建模为**项目绑定的神经符号（Neuro-Symbolic）工作台**：左侧切换研究项目，中间由研究 Agent 执行多轮**实验数据接地（Grounding）→ 假说与符号规则演化 → 双引擎验证**，右侧同步驱动 **Scryer Prolog（WebAssembly）符号知识库 / 状态搜索树** 与 **三栏知识网络**。

**[海王星发现 · 交互式工作台](http://127.0.0.1:8765/?case=neptune-lab)** · **[海王星发现 · 完整推演全景（N0–N11）](http://127.0.0.1:8765/?case=neptune)** · [冥王星推演树](http://127.0.0.1:8765/?case=pluto&state=S7)

[![冥王星教学案例的 14 个推演状态。当前选中 S7，蓝线标出从 S0 经 S6 到 S7 的路径，右侧显示舍弃该假说的依据。](docs/images/pluto-reasoning-tree.png)](https://science.inspiralai.com/?case=pluto&state=S7)

## 第一次看，从一个分支开始

完整案例可以直接浏览。交互案例只带初始观测和符号知识，后续推演依据 Agent 调取的教学档案和你在对话中补充的资料。访客可免登录在官网发起推演，研究进度保存在当前浏览器。

- **跟踪一个被舍弃的假说。** 打开冥王星案例，默认选中 S7「弥散星际尘埃带」。在搜索树里沿高亮线回到 S6，看看这条假说从哪里分出。中间的 Agent 栏显示该状态的评估，右下知识网络同步显示它的已有知识、假说与目标现象。节点下的 Q 值来自原教学案例的搜索记录。[冥王星推演树](https://science.inspiralai.com/?case=pluto&state=S7)
- **回看海王星发现史。** 完整案例保留参考项目的 12 个状态，从天王星 133″ 黄经偏差、替代假说检验，到定量预言和柏林观测。[海王星发现 · 完整案例](https://science.inspiralai.com/?case=neptune)
- **在对话中检验一个解释。** 打开海王星交互案例，直接发送示例问题，或在中间输入框改成自己的问题。Agent 会在对话中调取相关教学档案，记录出处，并用 Scryer Prolog 检验假说。看到预报的搜索坐标与容差后，点一次确认即可运行模拟望远镜。对话会给出这次巡天是否支持预报，并保留证据与检验记录；行星质量、轨道和 133″ 残差的拟合是另一项研究。[天王星轨道异常 · 交互体验](https://science.inspiralai.com/?case=neptune-lab)

[对照旧工具栏与新的对话操作](docs/images/neptune-demo-comparison.webp) · [查看一次案例对话](docs/images/neptune-agent-session.webp)

## 本地运行

使用 Node.js 24 和 pnpm 11.25.0。克隆后即可浏览案例、修改界面和运行测试，这些操作都无需模型密钥。

```sh
git clone https://github.com/sporeking/science.git
cd science
pnpm install --frozen-lockfile
pnpm start
```

打开[本地工作台](http://127.0.0.1:8765/)或直达[本地推演树](http://127.0.0.1:8765/?case=pluto&state=S7)。如果 8765 端口已占用，可在项目根目录的 `.env.local` 中设置 `PORT=8766`，重启后使用终端打印的地址。

**要用 DeepSeek 研究自己的问题**，首次配置时复制 [环境变量模板](.env.example) 为 `.env.local`，填写自己的 `DEEPSEEK_API_KEY`，然后重启服务。`DEEPSEEK_MODEL` 可覆盖默认模型。服务端读取密钥，Git 已忽略本地配置文件。

试着输入「劲度系数为 20 N/m 的理想弹簧伸长 0.1 m，弹力大小是多少？」。确认已知条件，把检验目标设为在 0.1 m 处对照 2 N，点击「生成推理图」。完成后可在树上回看假说，在「研究记录」里检查计算结果。

## 修改代码

前端使用原生 JavaScript 模块，开发服务器直接读取 `public/` 下的页面、脚本和样式。改完刷新浏览器即可查看效果；修改服务端代码或环境变量后重启 `pnpm start`。

| 想改什么 | 从这里开始 |
| --- | --- |
| 首页、问题输入、假说选择 | [首页结构](public/index.html) · [界面和研究流程](public/app.js) · [分步表单](public/build-view.js) |
| 推演树的布局、连线、选中态 | [状态树与导航](public/casebook.js) · [树的样式](public/casebook.css) |
| 分支如何继承已知条件，两种解释如何汇合 | [研究状态与快照](public/discovery.js) · [分支回归测试](tests/discovery.test.mjs) |
| 每个状态里的三栏知识图 | [由研究结果构图](public/graph-core.js) · [交互画布](public/dag-view.js) |
| 模型请求、数值检验、逻辑推导 | [研究 API](api.mjs) · [数值引擎](public/engine.js) · [逻辑引擎](public/logic.js) |
| 分享和离线回放 | [案例导出器](public/case-archive.js) · [公开案例快照](public/uranus.html) |

例如，修改树节点样式后，可在本地冥王星案例里依次点 S6、S7，核对路径高亮和右侧评估是否一起切换。此前的 2.4″ 双假说对照可以在[旧案例入口](https://science.inspiralai.com/?case=uranus)或[独立归档](public/uranus.html)打开。

## 提交 Pull Request

1. **从最新的 `main` 建分支。** 有仓库写权限的同事可以直接推送分支。通过 Fork 贡献时，先克隆自己的 Fork；下方的 `origin` 指向你克隆的仓库。

   ```sh
   git switch main
   git pull --ff-only https://github.com/miracle121388-a11y/science.git main
   git switch -c feat/tree-navigation
   ```

2. **修改并验证。** 在仓库根目录运行测试和构建。界面改动再按上面的案例走一遍；涉及计算或分支逻辑时，为改动补上对应的回归用例。

   ```sh
   pnpm test
   pnpm build
   git status --short
   git diff
   ```

3. **提交并打开 PR。** 下面以修改树样式为例，请将文件路径和提交说明换成自己的改动。

   ```sh
   git add public/casebook.css
   git diff --cached
   git commit -m "Improve selected state styling in the reasoning tree"
   git push -u origin HEAD
   ```

   在 GitHub 选择目标仓库 `miracle121388-a11y/science`、目标分支 `main` 和自己的改动分支。PR 描述写清改了什么、如何复现、验证结果是什么；视觉改动附前后截图。[创建 Pull Request](https://github.com/miracle121388-a11y/science/compare)

<details>
<summary><strong>资料、计算与保存</strong></summary>

- **资料与引用。** 可添加带文本层的 PDF、Word、文本、表格数据或图片。PDF 引文保留页码；图片支持坐标标定、取点和 CSV 导出。每份资料上限 16 MB，每会话最多 12 份；单次模型请求最多包含两张图片。PDF 最多提取前 60 页，每份文本最多送入 45,000 个字符。
- **计算与推理。** 数值引擎支持参数扫描、SI 量纲检查和固定步长四阶 Runge–Kutta 积分。逻辑引擎支持有限域正 Horn 规则和推导溯源；代数引擎可精确检验有理系数多项式恒等式。「研究工具」提供 Crossref、arXiv 检索和浏览器内科学 Python。
- **保存与复核。** 会话及附件保存在当前浏览器的 IndexedDB。通过「图谱工具」可导出包含全部分支的离线 HTML 或案例 JSON；重新载入 JSON 后可继续研究。单轮结果也可导出笔记本、符号规格、采样 CSV 等文件。
- **部署。** `pnpm build` 生成 Worker 入口 `dist/server/index.js`。托管资源见 [部署配置](.openai/hosting.json)；DeepSeek 密钥由部署环境注入。

</details>

冥王星教学案例沿用 Axioma 分享的 14 个状态与原始评估。1930 年的光学观测确认了冥王星的存在，后来的质量测量表明其引力不足以解释案例讨论的轨道残差。[原教学案例](https://ai.studio/apps/96064953-cbc9-4ffc-9fd9-b590cdcf6715) · [NASA/JPL 科学说明](https://ssd.jpl.nasa.gov/faq.html)
