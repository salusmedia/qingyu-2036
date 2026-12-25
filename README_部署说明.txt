《晴屿 2036 · 同班共居版》(v2) 部署与使用说明
==============================================

一、这是什么？
一座明亮温暖、零注册、靠 6 位房间码就能让同班同学住在一起的 2036 海滨未来小城。
无需账号、密码、手机号或邮箱，也不收集真名和学校信息。

二、目录结构
- server.py         Python 3 标准库后端（ThreadingHTTPServer + sqlite3，零第三方依赖）
- static/           前端资源（index.html / styles.css / data.js / app.js，无外部 CDN）
- Dockerfile        轻量容器镜像配置
- 部署配置文件      云端容器部署配置（健康检查路径 /health）

三、本地启动（一行命令）
1. 确保本机已安装 Python 3.9+
2. 在本目录执行：
   python3 server.py
3. 打开浏览器访问：http://localhost:8080
   如需指定数据目录与端口：
   DATA_DIR=./my_data PORT=8080 python3 server.py

四、云端部署要点
1. 使用 Dockerfile 启动，默认监听环境变量 PORT（未设置时为 8080）。
2. 健康检查路径为 /health（返回 HTTP 200 与 JSON 状态）。
3. 持久化建议：挂载一个持久卷到 /data，并设置环境变量 DATA_DIR=/data，重启后房间、小发明接龙与明信片数据不会丢失。
4. 房间隔离：每位同学通过 6 位房间码或 ?room=XXXXXX 邀请链接加入同一座城，不同房间的数据互不可见。

五、隐私与安全说明
- 仅使用自取昵称与小徽章，不收集任何个人身份信息。
- 后端自带基础长度限制、HTML 转义、轻量限频与不友善词汇过滤。
- 已屏蔽对 .py / .db / Dockerfile / 配置文件的直接 HTTP 访问。
