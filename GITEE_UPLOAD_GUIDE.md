# Gitee 上传说明

当前本机环境没有检测到 `git`，也没有 `node/npx`，因此无法由 Codex 自动通过浏览器或 git 命令上传。

## 建议上传内容

上传这些目录和文件：

- `recommender_system/`
- `data/steam_1000/`
- `scripts/`
- `tests/`
- `.gitignore`
- `GITEE_UPLOAD_GUIDE.md`

不要上传：

- `.idea/`
- `__pycache__/`
- `recommender_system/runtime/`
- `*.zip`

## 网页端上传

1. 打开你给的 Gitee 邀请链接并确认加入仓库。
2. 进入仓库文件页。
3. 使用“上传文件”上传整理后的项目文件。
4. 如果网页端不方便上传大量封面图片，建议安装 Git 后再推送。

## 安装 Git 后推送

```powershell
cd D:\30626\Documents\小学期
git init
git add .
git commit -m "Add Steam recommendation system"
git branch -M master
git remote add origin https://gitee.com/wang-xianghuang/123567.git
git push -u origin master
```
