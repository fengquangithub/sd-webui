# GitHub 开源发布 - 待办事项清单

## 🔴 必须完成（阻塞发布）

### 1. 替换占位符

运行以下命令自动替换（推荐）：
```bash
./scripts/prepare-release.sh YOUR_GITHUB_USERNAME your-email@example.com
```

或手动替换：

**README.md** - 替换 4 处 `YOUR_USERNAME`
```bash
sed -i '' 's/YOUR_USERNAME/your-github-username/g' README.md
```

**doc/GITHUB_RELEASE_DRAFT.md** - 替换 3 处 `YOUR_USERNAME`
```bash
sed -i '' 's/YOUR_USERNAME/your-github-username/g' doc/GITHUB_RELEASE_DRAFT.md
```

**SECURITY.md** - 替换邮箱地址
```bash
# 将 [your-email@example.com] 替换为你的实际邮箱
sed -i '' 's/\[your-email@example\.com\]/your-email@example.com/g' SECURITY.md
```

---

## 🟡 建议添加（提升专业性）

### 2. CODEOWNERS 文件（可选）
**位置**: `.github/CODEOWNERS`

指定代码审查负责人：
```
# 默认审查者
* @your-github-username

# 前端代码
frontend/ @your-github-username

# 后端代码
server/ @your-github-username

# 桌面应用
src-tauri/ @your-github-username
```

### 3. FUNDING.yml（可选）
**位置**: `.github/FUNDING.yml`

如果你接受赞助：
```yaml
# These are supported funding model platforms

github: [your-github-username]
patreon: # Replace with a single Patreon username
open_collective: # Replace with a single Open Collective username
ko_fi: # Replace with a single Ko-fi username
tidelift: # Replace with a single Tidelift platform-name/package-name e.g., npm/babel
community_bridge: # Replace with a single Community Bridge project-name e.g., cloud-foundry
liberapay: # Replace with a single Liberapay username
issuehunt: # Replace with a single IssueHunt username
otechie: # Replace with a single Otechie username
custom: ['https://your-payment-link.com']
```

### 4. SUPPORT.md（可选）
**位置**: `SUPPORT.md` 或 `.github/SUPPORT.md`

提供用户支持渠道：
```markdown
# Support

## Getting Help

Thank you for using SD WebUI! Here are some ways to get help:

### Documentation
- [README.md](README.md) - Quick start guide
- [User Manual](doc/用户手册.md) - Detailed usage instructions
- [Beta Release Notes](doc/RELEASE_NOTES_BETA.md) - Known issues and limitations

### Community Support
- [GitHub Issues](https://github.com/YOUR_USERNAME/StableDiffusionCppWebUI/issues) - Bug reports and feature requests
- [GitHub Discussions](https://github.com/YOUR_USERNAME/StableDiffusionCppWebUI/discussions) - Questions and general discussion

### Before Creating an Issue
1. Search existing issues to avoid duplicates
2. Check the documentation
3. Ensure you're using the latest version
4. For bugs, include:
   - macOS version
   - Hardware specs (M1/M2/M3, RAM)
   - Steps to reproduce
   - Error logs

### Response Time
We aim to respond to issues within 48 hours during weekdays.
```

### 5. 添加 .editorconfig（可选）
**位置**: `.editorconfig`

统一编辑器配置：
```ini
root = true

[*]
charset = utf-8
end_of_line = lf
insert_final_newline = true
trim_trailing_whitespace = true
indent_style = space
indent_size = 2

[*.md]
trim_trailing_whitespace = false

[Makefile]
indent_style = tab
```

### 6. 添加 CITATION.cff（可选，学术引用）
**位置**: `CITATION.cff`

如果希望被学术引用：
```yaml
cff-version: 1.2.0
message: "If you use this software, please cite it as below."
authors:
  - family-names: "Wang"
    given-names: "Fengquan"
title: "SD WebUI"
version: 0.1.0-beta
date-released: 2026-04-20
url: "https://github.com/YOUR_USERNAME/StableDiffusionCppWebUI"
repository-code: "https://github.com/YOUR_USERNAME/StableDiffusionCppWebUI"
license: MIT
```

---

## 🟢 后续优化（发布后）

### 7. GitHub Pages（可选）
创建在线文档站点：
- 使用 VitePress、Docusaurus 或 MkDocs
- 托管在 GitHub Pages
- 提供更友好的文档浏览体验

### 8. Discord/Slack 社区（可选）
建立实时交流社区：
- 创建 Discord 服务器
- 在 README 中添加邀请链接
- 促进用户互动

### 9. 演示视频/GIF（可选）
在 README 中添加：
- 功能演示 GIF
- 安装教程视频
- 使用示例截图

### 10. Badge 优化（可选）
添加更多徽章：
- 下载量统计
- 贡献者数量
- 最后更新时间
- 代码覆盖率

---

## 📊 优先级总结

| 优先级 | 任务 | 预计时间 | 影响 |
|--------|------|----------|------|
| 🔴 P0 | 替换占位符 | 5分钟 | 必须，否则链接无效 |
| 🟡 P1 | CODEOWNERS | 5分钟 | 提升协作效率 |
| 🟡 P1 | SUPPORT.md | 10分钟 | 改善用户体验 |
| 🟢 P2 | FUNDING.yml | 5分钟 | 如需要接受赞助 |
| 🟢 P2 | .editorconfig | 5分钟 | 统一代码风格 |
| 🟢 P3 | 其他优化 | 可变 | 锦上添花 |

---

## ✅ 快速检查清单

发布前确认：

- [ ] 所有 YOUR_USERNAME 已替换
- [ ] SECURITY.md 邮箱已更新
- [ ] README.md 链接正确
- [ ] CHANGELOG.md 格式正确
- [ ] 所有必要文件存在
- [ ] .gitignore 正确配置
- [ ] 敏感数据未泄露
- [ ] CI 工作流配置正确
- [ ] 测试通过

---

## 🚀 发布步骤回顾

1. ✅ 准备文件（已完成）
2. ⏳ 替换占位符（待完成）
3. ⏳ 提交代码
4. ⏳ 创建 GitHub 仓库
5. ⏳ 推送代码
6. ⏳ 打标签
7. ⏳ 创建 Release
8. ⏳ 配置仓库设置
9. ⏳ 推广分享

---

**下一步**: 运行 `./scripts/prepare-release.sh` 自动完成占位符替换！
