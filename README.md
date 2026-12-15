# 少室山 · 风云决

一款以《天龙八部》少室山之战为灵感的 **3V3 实时联机武侠团战** 网页游戏。  
Three.js 负责 3D 画面，Node.js + WebSocket 负责实时同步与战斗判定，Sculta 生成了场景石座模型。

> 非官方同人作品，仅供学习与交流。角色、武功名称及原著设定相关权利归原作者及权利人所有。代码以 MIT 协议开源。

## 玩法特色

- 3V3 实时联机：共享战场直接参战，无需建房或输入房间号
- 开局前 10 秒自动集结：新进入玩家自动平衡双方人数并分配侠客（优先所选侠客，冲突时分配对位侠客）
- 空位由电脑 AI 自动补齐，一个人也能立即开战，其他玩家可随时接管尚未倒下的电脑侠客
- 双方阵容经过数值平衡，角色血量提高、单局上限 240 秒，对局更耐打
- 支持键盘移动、手机摇杆和鼠标点击地面移动
- 360° 斜俯视 3D 战场、雨夜古寺、红枫、灯火与实时技能特效
- 服务器权威战斗判定：伤害、控制、治疗、中毒、反弹、护盾
- 客户端本地移动预测 + 30Hz 状态同步
- 战斗反馈：伤害 / 治疗飘字、命中停顿、震屏、格挡提示、连击计数与击杀播报
- 自带 FPS / 延迟显示
- 支持电脑键盘与手机触屏
- 自带访问密钥网关门禁，可安全地反向代理到 VPS

## 六位侠客与技能

### 青岚

| 侠客 | 普攻 J | 绝技 K | 大招 L |
| --- | --- | --- | --- |
| **乔峰** | 亢龙有悔：掌力震击身前敌人 | 飞龙在天：突进并震晕 0.7 秒 | 震惊百里：范围重击并击退 |
| **虚竹** | 天山六阳掌：至阳掌力范围攻击 | 生死符：定身周围敌人 1.5 秒 | 北冥神功：吸取敌人内力并为附近队友回血 |
| **段誉** | 少商剑：六脉神剑远程剑气 | 凌波微步：瞬移并短暂无敌 | 六脉神剑：剑气贯穿直线敌人 |

### 赤霄

| 侠客 | 普攻 J | 绝技 K | 大招 L |
| --- | --- | --- | --- |
| **游坦之** | 冰蚕毒掌：持续寒毒伤害 | 神足经：护体减伤并冻结近敌 | 冰蚕寒毒：范围爆发、震退并施毒 |
| **慕容复** | 慕容剑法：横扫身前敌人 | 斗转星移：化解并反弹伤害 | 参合指：指力贯穿直线敌人 |
| **丁春秋** | 三阴蜈蚣爪：远程施毒 | 腐尸毒：留下持续毒雾 | 化功大法：吸取周围敌人气血 |

### 通用招式

| 操作 | 按键 | 冷却 | 说明 |
| --- | --- | --- | --- |
| 闪避 | 空格 | 1 秒 | 向移动方向位移 3.4 米，无敌约 0.42 秒 |
| 格挡 | F | 1 秒 | 招架 0.6 秒，减免 70% 伤害并免疫控制 |

### 基础操作

- `W A S D`：移动，或直接鼠标左键点击战场地面移动
- `J / K / L`：普攻 / 绝技 / 大招，按住可连续施放
- `空格`：闪避
- `F`：格挡
- 手机：左侧摇杆移动，右侧按钮施放

## 本地运行

要求：**Node.js 20+**（推荐 22）。

```bash
npm install
npm run dev
```

打开 <http://localhost:8787>。

局域网内其他电脑可以访问 `http://<你的局域网IP>:8787`，同一 Wi-Fi 下即可联机。

## 构建独立部署包

```bash
npm run build
```

输出到 `arena/render/`：

- `app.js`：已打包的客户端脚本
- `index.html`、`title.ttf`、`OFL.txt`
- `server.mjs`：可独立运行的 Node 服务器（内嵌客户端资源）
- `package.json`

```bash
cd arena/render
npm install --omit=dev
npm start
```

## 部署到云服务器 / Render

### Render

仓库根目录包含 `render.yaml`，也可以直接新建 Web Service：

- Build Command：`npm install`
- Start Command：`npm start`
- 环境变量 `PORT` 由平台自动注入

> 免费实例会在无流量约 15 分钟后休眠，首次唤醒可能需要几十秒。国内访问 Render 新加坡节点延迟可能较高，固定好友试玩建议使用国内 VPS 或虚拟局域网。

### 国内 VPS + Nginx / 网关

游戏服务默认监听 `8787`，建议只绑定本机：

```bash
HOST=127.0.0.1 PORT=8787 node arena/server.mjs
```

如果公网只开放了特定端口，可使用自带的密钥网关，把游戏放到带随机密钥的路径下，其他路径返回 404：

```bash
PORT=27011 GAME_PORT=8787 CONTENT_PORT=0 KEY=请换成至少16位随机字符 \
  node arena/gateway.mjs
```

然后访问 `http://<服务器IP>:27011/s/<KEY>/`。  
也支持用 `nginx` 反向代理，注意同时转发 WebSocket 的 `Upgrade` / `Connection` 头。

> 不要把真实密钥、私钥、`.env`、`gateway.env` 提交到仓库。

## 代码结构与修改指南

```text
.
├── arena/
│   ├── index.html     # 大厅 / 选角 / 战况 HUD 的页面与样式
│   ├── client.js      # 客户端：联网、输入、渲染同步、预测、特效
│   ├── server.mjs     # Node WebSocket 共享战场、选角、输入、状态广播
│   ├── match.mjs      # 纯逻辑战斗引擎：技能判定、伤害、控制、AI
│   ├── roles.mjs      # 六位侠客数据：名称、配色、血量、技能表
│   ├── gateway.mjs    # 带访问密钥路径的 HTTP / WebSocket 网关
│   ├── bundle.mjs     # esbuild 客户端打包函数
│   ├── deploy.mjs     # 生成 arena/render 独立部署包
│   ├── test.mjs       # 多客户端联机测试（需先启动服务器）
│   └── title.ttf      # 标题书法字体（OFL）
├── ink/
│   ├── world.js       # Three.js 场景、天空、古寺、灯火、雨雪粒子
│   ├── actor.js       # 参数化角色模型、披风 / 围巾 / 动作姿态
│   ├── temple.glb     # Sculta 生成的石座模型
│   ├── temple.sculta  # Sculta 建模源文件
│   └── OFL.txt        # 字体许可证
├── render.yaml
├── LICENSE            # MIT
└── package.json
```

常见修改入口：

- **改角色名字、背景、技能名 / 冷却 / 描述**：`arena/roles.mjs`
- **改技能数值与效果逻辑**（wave、rush、blast、ice、north、burst、reflect、drain 等）：`arena/match.mjs` 的 `cast` / `deal`
- **改界面、按钮、标题、提示**：`arena/index.html`
- **改输入、画面同步、特效表现**：`arena/client.js`
- **改 3D 角色造型与动作**：`ink/actor.js`
- **改场景、建筑、雨夜光照**：`ink/world.js`

修改后执行：

```bash
npm run build   # 重新生成 arena/render 独立部署包
node arena/server.mjs
```

## 联机测试

先启动服务器：

```bash
node arena/server.mjs
```

另开终端：

```bash
npm test
```

测试会模拟 4 个客户端，检查开局倒计时、自动平衡组队、对局中接管电脑侠客、重复入席校验、状态同步、退出释放座位与电脑接管。

## 技术栈

- Three.js 0.187
- ws 8
- esbuild 0.28
- Sculta（静态模型建模，运行时不需要）
- Node.js 20+

## 许可证

- 项目代码：[MIT](./LICENSE)
- 标题字体 Ma Shan Zheng：[SIL Open Font License 1.1](./OFL.txt)
