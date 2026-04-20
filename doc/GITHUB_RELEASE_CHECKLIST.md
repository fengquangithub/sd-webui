# GitHub 开源发布准备清单

## ✅ 已完成的工作

### 1. 基础文件创建

- ✅ **LICENSE** - MIT 许可证文件
- ✅ **SECURITY.md** - 安全策略文档
- ✅ **.gitattributes** - Git 属性配置（行尾处理、二进制文件标识）

### 2. GitHub 配置文件

- ✅ **.github/ISSUE_TEMPLATE/bug_report.md** - Bug 报告模板
- ✅ **.github/ISSUE_TEMPLATE/feature_request.md** - 功能请求模板
- ✅ **.github/PULL_REQUEST_TEMPLATE.md** - PR 模板
- ✅ **.github/workflows/ci.yml** - CI 自动化测试工作流

### 3. 文档更新

- ✅ **README.md** 
  - 添加 Beta 标识
  - 添加 GitHub Actions、License、Release、Platform 徽章
  - 添加 Beta 版本警告框
  - 更新系统要求（强调仅支持 macOS Apple Silicon）
  - 新增"已知问题"章节
  - 更新贡献部分

- ✅ **CHANGELOG.md**
  - 采用 Keep a Changelog 格式
  - 添加 v0.1.0-beta 详细记录
  - 包含功能列表、测试状态、下一步计划
  - 保留原有 v1.0.0 作为内部版本记录

- ✅ **CONTRIBUTING.md**
  - 更新前置要求（强调当前平台限制）
  - 新增跨平台测试说明和鼓励贡献

- ✅ **doc/RELEASE_NOTES_BETA.md** - 详细的 Beta 版本说明
  - 版本信息和测试平台
  - 已实现功能完整列表
  - 测试状态（已测试/未完全测试）
  - 已知问题分类（Critical/Major/Minor）
  - 系统要求（最低/推荐/不支持）
  - 安装选项
  - 测试建议
  - 路线图（v0.1.x → v1.0.0）
  - 贡献指南

- ✅ **doc/GITHUB_RELEASE_DRAFT.md** - GitHub Release 描述模板

### 4. .gitignore 优化

- ✅ 移除 doc/ 和 docs/ 的排除规则（保留文档目录）
- ✅ 细化 uploads 和 outputs 路径
- ✅ 确认数据库文件、日志等敏感数据已被排除

---

## 📋 下一步操作（需要手动执行）

### 第一步：替换占位符

在以下文件中将 `YOUR_USERNAME` 替换为你的 GitHub 用户名：

1. **README.md** (4处)
   ```bash
   # 使用 sed 批量替换（macOS）
   sed -i '' 's/YOUR_USERNAME/your-github-username/g' README.md
   ```

2. **doc/GITHUB_RELEASE_DRAFT.md** (多处链接)
   ```bash
   sed -i '' 's/YOUR_USERNAME/your-github-username/g' doc/GITHUB_RELEASE_DRAFT.md
   ```

3. **SECURITY.md** (2处邮箱地址)
   - 将 `[your-email@example.com]` 替换为你的实际邮箱

### 第二步：提交代码到 Git

```bash
# 查看所有更改
git status

# 添加所有新文件和修改
git add .

# 提交（遵循 Conventional Commits）
git commit -m "chore: prepare for beta release on GitHub

- Add LICENSE, SECURITY.md, .gitattributes
- Create GitHub issue templates and CI workflow
- Update README with beta warnings and badges
- Add comprehensive RELEASE_NOTES_BETA.md
- Update CHANGELOG with v0.1.0-beta entry
- Optimize .gitignore rules
- Prepare documentation for open source release"

# 如果还没有远程仓库，先创建 GitHub 仓库后执行：
git remote add origin https://github.com/YOUR_USERNAME/StableDiffusionCppWebUI.git

# 推送主分支
git branch -M main
git push -u origin main
```

### 第三步：创建 GitHub 仓库

1. 访问 https://github.com/new
2. 填写信息：
   - **Repository name**: `StableDiffusionCppWebUI` 或 `sd-webui`
   - **Description**: `Modern Web UI for stable-diffusion.cpp - Beta release for macOS Apple Silicon`
   - **Visibility**: Public
   - **Initialize**: ❌ 不要勾选任何初始化选项
3. 点击 "Create repository"

### 第四步：推送代码

```bash
# 添加远程仓库（替换 YOUR_USERNAME）
git remote add origin https://github.com/YOUR_USERNAME/StableDiffusionCppWebUI.git

# 推送到 GitHub
git push -u origin main
```

### 第五步：打标签并发布 Release

```bash
# 创建预发布标签
git tag -a v0.1.0-beta -m "Beta release - Early preview for macOS Apple Silicon"

# 推送标签
git push origin v0.1.0-beta
```

然后在 GitHub 网页端：

1. 访问 https://github.com/YOUR_USERNAME/StableDiffusionCppWebUI/releases/new
2. 选择标签 `v0.1.0-beta`
3. 标题：`SD WebUI v0.1.0-beta (Early Preview)`
4. 勾选 ☑️ "Set as a pre-release"
5. 复制 `doc/GITHUB_RELEASE_DRAFT.md` 的内容到描述框
6. 记得替换其中的 `YOUR_USERNAME` 为你的实际用户名
7. 点击 "Publish release"

### 第六步：配置仓库设置

在 GitHub 仓库页面：

1. **Settings → General**
   - Description: `Modern Web UI for stable-diffusion.cpp - Beta release for macOS Apple Silicon`
   - Topics: 添加以下标签
     ```
     stable-diffusion, ai-image-generation, tauri, react, typescript, bun, metal, apple-silicon, gguf, webui, beta
     ```

2. **Settings → Features**
   - ✅ Enable Issues
   - ✅ Enable Projects
   - ☑️ Enable Discussions（可选）

3. **Settings → Branches**（可选，后期添加）
   - 添加分支保护规则
   - Require pull request reviews before merging

### 第七步：验证 CI 工作流

推送后，GitHub Actions 应该自动运行：

1. 访问 https://github.com/YOUR_USERNAME/StableDiffusionCppWebUI/actions
2. 查看 CI 工作流是否成功执行
3. 如果有失败，检查并修复问题

### 第八步：推广分享

#### 技术社区

- **Reddit**:
  - r/StableDiffusion
  - r/MachineLearning  
  - r/macapps
  - r/AppleSilicon

- **Hacker News**: Show HN

- **Twitter/X**: 
  ```
  Excited to announce the beta release of SD WebUI! 🎨
  
  A modern Web UI for stable-diffusion.cpp, optimized for macOS Apple Silicon.
  
  ✨ Text-to-Image, Image-to-Image, Inpainting, Upscaling
  🚀 Built with React + Bun + Tauri
  💻 macOS M1/M2/M3 only (for now)
  
  Check it out: [GitHub Link]
  
  #StableDiffusion #AI #OpenSource #macOS
  ```

- **中文社区**:
  - V2EX
  - 知乎
  - 掘金
  - 少数派

#### 创建 Issue 标签

在 GitHub Issues → Labels 中创建：

- `bug` (红色)
- `enhancement` (蓝色)
- `good first issue` (绿色)
- `help wanted` (黄色)
- `question` (紫色)
- `documentation` (橙色)
- `beta-feedback` (粉色)

---

## 🔍 发布前最终检查

### 文件完整性

```bash
# 确认所有必要文件存在
ls -la LICENSE SECURITY.md .gitattributes
ls -la .github/ISSUE_TEMPLATE/
ls -la .github/workflows/
ls -la doc/RELEASE_NOTES_BETA.md
ls -la doc/GITHUB_RELEASE_DRAFT.md
```

### 文档内容检查

- [ ] README.md 中的 YOUR_USERNAME 已替换
- [ ] SECURITY.md 中的邮箱地址已更新
- [ ] 所有链接指向正确的 GitHub 仓库地址
- [ ] CHANGELOG.md 格式正确
- [ ] RELEASE_NOTES_BETA.md 内容完整

### Git 状态检查

```bash
# 确保没有未提交的更改
git status

# 应该是 clean working tree 或者只有预期的更改
```

### 敏感数据检查

```bash
# 确认没有敏感文件被追踪
git ls-files | grep -E "\.(db|env|key|pem)$"

# 应该没有输出
```

---

## 📊 预期效果

完成后，你的 GitHub 仓库将具有：

1. ✅ 专业的开源项目结构
2. ✅ 清晰的 Beta 版本标识和警告
3. ✅ 完善的 Issue 和 PR 模板
4. ✅ 自动化 CI 测试流程
5. ✅ 详细的文档和路线图
6. ✅ 明确的贡献指南
7. ✅ 透明的已知问题列表

这将帮助吸引早期采用者和贡献者，同时管理好用户预期。

---

## 🎯 后续维护建议

### 每周任务

- [ ] 检查并回复新 Issues
- [ ] 审查并合并优质 PRs
- [ ] 更新文档（如有需要）

### 每 2-4 周

- [ ] 发布小版本更新（v0.1.1, v0.1.2...）
- [ ] 更新 CHANGELOG
- [ ] 收集用户反馈，优先修复高频 Bug

### 社区互动

- [ ] 回应 Discussions 中的问题
- [ ] 感谢贡献者
- [ ] 分享项目进展和里程碑

---

## 📞 需要帮助？

如果在发布过程中遇到问题：

1. 检查 GitHub Docs: https://docs.github.com/en/repositories
2. 搜索现有 Issues
3. 参考其他类似项目的做法

---

**祝发布顺利！** 🚀
