# 江岸通 4.3 · T06

市集经营、企业转型诊断、双语住客服务、私人信件和咖啡排班共用账号及数据库。前端位于 public，Python 服务位于 server.py、portal.py、engine.py 与 features。业务入口需要服务运行。

## 初次启动

1. 解压完整目录。在 Windows 安装 [Python 3.11](https://www.python.org/downloads/)，确认终端中的 python 为这个解释器。
2. 在项目根目录运行以下三行。第一次安装需要访问 Python 包源。已安装依赖的环境可跳过。

```bat
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe -B verify.py
```

3. 双击「启动江岸通.cmd」，首次启动会自动打开带本机管理员权限的浏览器会话。请立即在「管理员」给 admin 设置独立长密码。关闭服务使用 Ctrl+C。再次打开访问 [首页](http://127.0.0.1:18766/)，或从首页注册普通账号。请在访客使用的同一浏览器中完成注册，已有账号登录不会合并访客数据。
4. 手机同网测试时先关闭本机服务，再双击「同网手机访问.cmd」。在可信 Wi-Fi 中用手机访问启动窗口显示的局域网地址。请勿通过未加密的局域网传递真实账号、密信或住客资料。跨网使用需部署 HTTPS。

## 业务流程

管理后台在 [运营概览](http://127.0.0.1:18766/admin/) 汇总五项服务。点击「独立前台」，用另一会话模拟顾客和员工。浏览器要允许 localhost 与 127.0.0.1 使用各自的 Cookie。后台登录与普通用户权限在服务器区分。不要向他人分享启动时的一次性凭证。

| 入口 | 怎么操作 | 复核重点 |
| --- | --- | --- |
| [30 巷里集](http://127.0.0.1:18766/30/) | 说出店名、商品单价、地点和时间。对照原话，确认提取结果，再发布二维码。改价后原码可继续用。 | 宣传词和异常报价拦截属于辅助检查。请摊主核对价格、时间及商品图。跨设备须使用同网或公网地址。 |
| [31 知径](http://127.0.0.1:18766/31/) | 用七个问题比较三种方案，调整日费率和预算，下载报告。报告页可导入 UTF-8 CSV 或 TXT，每行一项业务异常。 | 样单在本机按关键词分类。对照未归类项后再确认。服务器只保存类别和计数。旧报告敏感承诺在读取时屏蔽，历史源记录保留。 |
| [32 巴公房子](http://127.0.0.1:18766/32/) | 中文或英文提问，核对手册和史料。多个主题可选准转交的事项，接待台回复后在原浏览器查看。 | 示例须知须由酒店核实发布。未核实的回答使用明确标识的手册或转前台。拒绝证件资料，工单只传主题和语言。 |
| [33 Mark 印](http://127.0.0.1:18766/33/) | 选择卡片容量和读信地址，输入三段话，比较润色前后。超出容量可逐句取舍、撤销或保留原稿。确认后封存，按需存信或下载。 | 容量以实际导出的 NDEF 文件为准。读信地址需长期可用的 HTTPS 服务。实体卡应空白且有足够容量。试拆后另存离线备份，口令自行保管。 |
| [34 同班咖啡](http://127.0.0.1:18766/34/) | 在后台新增、改名或删除虚构员工，发邀请码。员工认领、通过培训和设置时段后可上岗。店长点「替班与交接」发起单次邀请，接班人确认后生效。 | 新库初始 20 个虚构昵称。预排与具备上岗资格分开统计。用北京时间核对具体班次，接班仅当次有效。已开工或暂停中的班次须先结算。无合格人选时不擅自排人。 |

## 复核与数据边界

- 项目根目录双击「启动江岸通.cmd」或执行 `python server.py`。前端公共请求由 `public/hub.js` 发往 `/api/{area}/{op}`，后端由 `server.py` 的 `dispatch` 分派到 `features/app30.py` 至 `features/app34.py`，管理请求由 `operations.py` 处理。`portal.py` 只在当前账号可读范围内搜索。数据库由服务端读写。
- 核对一条操作时，在浏览器查看实际输入与返回值，保存后重新打开；导出文件另行打开核实。请使用虚构资料，避免在画面中显示密钥、临时凭证、真实员工、住客或经营数据。
- 首次试用可在第 31 题选「江城焙坊」样例，导入 `复测样单/烘焙库存.csv`。先看本机预览，确认计数后观察首选方案和报价。提供的两份质检样单可对比同业不同问题的试点优先级。不会往运营库自动填入样单。
- 解压包内附离线 Git 记录。在另一个空位置运行 `git clone 源码记录.bundle JiangAnTong`，然后 `git -C JiangAnTong log -2 --oneline` 查看本次实际升级和升级前的源码快照。将最新提交号与「提交号.txt」核对。公开发布前自行复核授权范围和敏感信息。此记录只包含本项目，不包含其他比赛工程。
- 首页和后台支持明暗模式。普通表单提供麦克风听写，敏感口令、临时凭证、附件等手动处理。听写为草稿，须用户确认。在线服务可能联网处理语音。Windows 本机地址可选已安装的中文离线引擎。咖啡排班的语音指令与表单听写分开，执行前可核对。有关部署和授权详见「使用说明.txt」。

## 模型来源、配置及引用


- 本工程使用赛事方提供的 [SAIG 模型服务](https://llm.markyin.com/saig/)。engine.py 中的默认模型标识为 `qwen4-max`，默认请求地址为 [聊天补全接口](https://llm.markyin.com/v1/chat/completions)。该标识由网关解析，底层权重、版本、调用额度和授权范围以服务方实际配置为准。接口协议参考 [Chat Completions](https://platform.openai.com/docs/api-reference/chat/create)。
- 后端优先使用环境变量 `T06_API_KEY` 与 `T06_MODEL`，也可读取 `SAIG_API_KEY` 与 `SAIG_TEXT_MODEL`。在 Windows 当前操作系统账号下，可兼容已有赛事加密配置。新电脑需单独配置授权。变更后重启。不要把密钥写入仓库、网页、日志或压缩包。
- 更换网关时，同时设置 `T06_MODEL_URL` 为完整 HTTPS 聊天补全接口，另配 `T06_API_KEY` 和该服务支持的 `T06_MODEL`。正式运营前应核对数据处理范围和使用授权。设置 `T06_NO_AI=1` 可关闭模型请求。没有可用模型时仍可使用手动开店、规则诊断、手册、信件加密、排班与工时等功能。
- 首页语义检索发送查询词，个人记录在本站按账号检索。店铺只提交相应公开信息，诊断建议提交分类字段，对话提交问题和必要的近期上下文。酒店使用提问及相关手册内容。时间胶囊只在用户选择片段并同意后调用模型。咖啡排班仅发送培训要点或汇总数据。不要提交隐私、证件、口令或经营机密。
- 网页中的场景与商品配图为原工程的 AI 示意图。原始素材未记录可复核的具体出图模型。运营者需用有授权的实拍图核对商品和场地。图形不得作为真实酒店或实际商品的证明。

### 代码和组件

- [FastAPI](https://fastapi.tiangolo.com/) 和 [Uvicorn](https://www.uvicorn.org/) 提供 HTTP 接口与服务进程。依赖区间见 requirements.txt。
- [SQLite](https://sqlite.org/) 通过 [Python sqlite3](https://docs.python.org/3/library/sqlite3.html) 提供数据库。店铺二维码采用 [qrcode-terminal](https://github.com/gtanner/qrcode-terminal) 内的 Kazuhiko Arase QRCode 实现，MIT 许可保留在 public/30/qr.js。
- 浏览器功能参考 [Web Crypto](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API)、[Web NFC](https://developer.mozilla.org/en-US/docs/Web/API/Web_NFC_API)、[Web Speech](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API)。语音支持随设备和浏览器而异，系统可能在线处理语音。

### 住客手册所引用的公开资料

以下链接来自 features/app32.py 中的城市指南。酒店自身须知需要由前台独立核验和发布。

- [武汉市政府 · 巴公房子复活记](https://www.wuhan.gov.cn/sy/whyw/202205/t20220525_1976737.shtml)
- [武汉市政府 · 修缮与开放](https://www.wuhan.gov.cn/sy/whyw/202412/t20241206_2494358.shtml)
- [市政府 · 黎黄陂路](https://www.wuhan.gov.cn/sy/whyw/202311/t20231108_2297078.shtml)
- [武汉市文旅局 · 汉口漫步](https://m.thepaper.cn/newsDetail_forward_23925711)
- [高德地图 · 酒店位置](https://www.amap.com/place/B0JU3C3BHI)
- [武汉市政府 · 汉口江滩](https://www.wuhan.gov.cn/zjwh/whrw/202408/t20240816_2442774.shtml)
- [武汉市政府 · 机场交通](https://www.wuhan.gov.cn/sy/whyw/202404/t20240416_2389079.shtml)
- [武汉市政府 · 循礼门换乘](https://www.wuhan.gov.cn/sy/whyw/202610/t20261030_2870666.shtml)

## 持久化、测试和部署

- 默认数据库为当前 Windows 账号下的 `%USERPROFILE%\AppData\Local\JiangAnTong\jiang.db`。可设置 `T06_DATA_DIR` 指向受限持久目录。不要将数据库、备份或配置放进 public。升级保留原有业务数据及已发布须知，过期会话和过期工单按原有策略清理。旧库若保留过往样本岗位或排班，请先备份，并由运营人员核实或切换到新的业务目录。
- `python -B verify.py` 校验交付文件摘要，并启动独立的临时数据库，关闭模型调用，写入五项测试记录。进程重启后通过真实接口读回记录，再检查 SQLite 完整性。信箱测试只检查测试封包的存取。该命令需要空闲本机端口和已安装依赖，不更改业务库。
- 备份可运行 `python server.py --backup D:\Backup\jiang.db`，目标父目录需存在，文件须为新文件。恢复前停止服务并保留原目录，在新的受限目录中使用备份文件作为 jiang.db。清理旧会话并验证完整性后再接入业务。勿把一个目录中的 WAL 文件混入另一个目录。
- 生产部署使用独立低权限服务账号、单进程、HTTPS 反向代理，设置 `T06_PUBLIC_URL` 为不带路径的 HTTPS 站点根地址。首次启动设置 `T06_ADMIN_PASSWORD`，运行 `python server.py --no-browser`。代理转发至 127.0.0.1:18766，保留原 Host 与 Origin，模型调用超时建议超过 100 秒。反向代理需限制访问频率和请求体，日志脱敏。每个经营主体独立部署。没有附带公网站点或外部平台账号。

