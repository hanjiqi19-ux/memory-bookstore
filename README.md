# 记忆书店 · 家人故事

这是可以直接发布到 GitHub Pages 的静态网站。入口是根目录的 `index.html`，无需安装依赖或运行构建命令。

## 发布网站

1. 先把 ZIP 解压到空文件夹。若想保留原网站，请新建仓库，或先备份原仓库。
2. 将解压后的文件全部提交到仓库的 `main` 分支根目录。请保持文件名和大小写不变。打开仓库首页应直接看到 `index.html`、`auth-config.js` 和各个图片文件。使用 Git 上传时也请保留 `.nojekyll`。
3. 在仓库的 **Settings → Pages → Build and deployment**，将 Source 选为 **Deploy from a branch**，选择 **main** 和 **/ (root)**，点击 **Save**。
4. 打开 Pages 显示的 HTTPS 地址。用户 `hanjiqi19-ux` 的 `memory-bookstore` 仓库使用默认地址时，网址为 `https://hanjiqi19-ux.github.io/memory-bookstore/`。更换仓库名或绑定域名后，请以实际发布地址为准。

[GitHub Pages 发布设置](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## 游客使用

发布后可以直接体验推窗、家人圈本机内容、去串门、记忆书房、人物档案、家庭关系图、本机家庭计划与相册、回忆墙、家族年表与历史书、导出和页脚花草互动。

- 游客资料存在当前浏览器的网站存储中。清除网站数据、更换浏览器、换域名均会影响读取。部署包不包含个人记录。
- 从电脑本地文件迁往网站前，请在原页面的「我的」导出个人回忆备份和完整档案。上线后可用 JSON 导入个人回忆。完整档案 ZIP 用于留存，不能自动恢复整个家庭空间。
- 录音需要允许麦克风访问。朗读和语音转写取决于设备、浏览器以及可用的中文语音。关闭页面动效或系统启用减少动态效果时，花草会静止。

## 启用账号与家人协作

默认的 `auth-config.js` 留空，发布静态页面不会自动开通云端。要启用注册、登录、跨设备同步、申请加入家庭或家族、分享、补充与撤回，请创建 Supabase 项目并按 [账号配置指南](AUTH.md) 操作。

在 Supabase SQL Editor 中按次序执行同目录的四个文件。

1. `supabase-schema.sql`
2. `shared-family-schema.sql`
3. `memory-sharing-schema.sql`
4. `family-room-schema.sql`

启用邮箱登录，将实际站点的完整 HTTPS 地址（含仓库路径和结尾斜杠）填入 Site URL 和 Redirect URLs。如果还使用 `index.html` 结尾的地址登录，也把该地址加入 Redirect URLs。编辑 `auth-config.js`，只填写项目 URL 与公开 publishable key，再提交更新。请勿提交数据库密码、高权限密钥、个人备份或家人照片。

浏览器客户端随包提供，只有配置后才加载 `supabase-client.js`。运行云端功能仍需连接自己的 Supabase 服务。许可见 [SUPABASE-LICENSE.txt](SUPABASE-LICENSE.txt)。

## 发布后检查

- 用手机和电脑各打开一次网址，推窗后切换人物、家庭和我的。保存一条测试回忆，刷新后检查详情、照片、回听和导出。
- 在本机家庭空间新建一条计划，查看家庭回忆、相册和家族年表。点击页脚蒲公英确认种子能飘出页脚。
- 配置云端后，用两个不同的浏览器会话注册两个测试账号。确认邀请在审批前无法读取、审批后可见、私密故事不会对其他账号显示。撤回分享后刷新另一端确认记录不再可见。请另行测试邮箱验证与密码重置链接。
