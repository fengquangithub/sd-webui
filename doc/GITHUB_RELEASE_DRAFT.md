# GitHub Release Description Template for v0.1.0-beta

Copy and paste this into the GitHub Release description field.

---

## 🎉 SD WebUI v0.1.0-beta - Early Preview Release

This is the first public preview release, aimed at collecting community feedback and early testing.

> ⚠️ **Important**: This is a beta release. It may contain bugs and instability. Only recommended for testing environments.

---

## 📋 Version Information

- **Version**: v0.1.0-beta
- **Release Date**: 2026-04-20
- **Tested Platform**: macOS Apple Silicon (M1/M2/M3) only
- **Stability**: Core features functional, some advanced features still in testing

---

## ✨ Key Features

### Core Functionality
- 🎨 Text-to-Image (txt2img)
- 🖼️ Image-to-Image (img2img)
- ✏️ Inpainting with canvas mask editor
- 🔍 Upscaling with Real-ESRGAN (2x/4x)
- 📦 Model management and switching
- 📚 History gallery with virtual scrolling
- ⚙️ Preset management
- 📊 Resource monitoring

See [CHANGELOG.md](CHANGELOG.md) for complete feature list.

---

## 📥 Installation

### Option 1: Run from Source (Recommended)

```bash
# Clone repository
git clone https://github.com/fengquangithub/StableDiffusionCppWebUI.git
cd StableDiffusionCppWebUI

# Install dependencies
bun install

# Start development server
bun run dev
```

Access at http://localhost:5173

### Option 2: Build Desktop App

```bash
# Build Tauri application
bun run build:tauri

# DMG installer located at:
# src-tauri/target/release/bundle/dmg/
```

> ⚠️ DMG is not notarized by Apple. First launch requires right-click → Open

---

## ⚠️ Known Limitations

1. **Platform**: Only supports macOS Apple Silicon
2. **Model Compatibility**: Only tested with select GGUF models
3. **Memory**: 16GB+ RAM recommended
4. **Initial Load**: Model loading takes 30-60 seconds on first run
5. **API Stability**: Breaking changes may occur in future versions

See [RELEASE_NOTES_BETA.md](doc/RELEASE_NOTES_BETA.md) for detailed information.

---

## 🐛 Reporting Issues

Encountered a problem? Please:

1. Search existing [Issues](https://github.com/fengquangithub/StableDiffusionCppWebUI/issues)
2. Create new Issue using [Bug Report Template](.github/ISSUE_TEMPLATE/bug_report.md)
3. Include:
   - macOS version
   - Hardware specs (M1/M2/M3, RAM)
   - Model file used
   - Error logs
   - Reproduction steps

---

## 🤝 Contributing

Contributions are welcome!

- Read [CONTRIBUTING.md](CONTRIBUTING.md)
- Check [Good First Issues](https://github.com/fengquangithub/StableDiffusionCppWebUI/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22)
- Submit Pull Requests

---

## 📚 Documentation

- [README.md](README.md) - Project overview
- [User Manual](doc/用户手册.md) - Usage guide
- [Architecture Design](doc/架构设计文档.md) - Technical docs
- [Contributing Guide](CONTRIBUTING.md) - Development guidelines
- [Beta Release Notes](doc/RELEASE_NOTES_BETA.md) - Detailed beta notes

---

## 🔮 Roadmap

- **v0.1.x**: Bug fixes and improvements
- **v0.2.0**: Expanded model testing, performance optimizations
- **v0.3.0**: Experimental Windows/Linux support
- **v1.0.0**: Stable release

---

**Thank you for being an early tester!** 🎨

Your feedback helps us build a better product. Don't hesitate to share your thoughts, report issues, or contribute code.

Happy generating! ✨
