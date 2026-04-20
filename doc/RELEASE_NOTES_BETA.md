# SD WebUI v0.1.0-beta - Release Notes

## 📋 Version Information

- **Version**: v0.1.0-beta
- **Release Date**: 2026-04-20
- **Status**: Early Preview / Beta
- **Tested Platform**: macOS Apple Silicon (M1/M2/M3) only
- **Stability**: Core features functional, some advanced features still in testing
- **API Stability**: Not guaranteed - breaking changes may occur

---

## ⚠️ Important Notice

> This is a **beta release** intended for early adopters and testers. Please be aware of the following:
> 
> - **Limited Platform Support**: Currently tested only on macOS Apple Silicon
> - **Incomplete Testing**: Not all features have been thoroughly tested with all models
> - **Potential Bugs**: You may encounter bugs or unstable behavior
> - **API Changes**: The API may change in future versions without backward compatibility
> - **Not Production Ready**: Not recommended for production or critical use cases
> 
> We welcome your feedback and bug reports to help improve the project!

---

## ✨ Implemented Features

### Core Generation Features

#### Text-to-Image (txt2img)
- ✅ Complete prompt editor with weight syntax support
- ✅ Parameter adjustment panel (steps, CFG scale, sampler, etc.)
- ✅ Negative prompt support
- ✅ Seed control and randomization
- ✅ Batch generation support

#### Image-to-Image (img2img)
- ✅ Image upload and preview
- ✅ Denoising strength control
- ✅ Strength slider for variation intensity
- ✅ Multiple image format support (PNG, JPG, WebP)

#### Inpainting
- ✅ Canvas-based mask editor
- ✅ Brush size and opacity control
- ✅ Local repainting with mask guidance
- ✅ Mask preview and editing tools

#### Upscaling
- ✅ Real-ESRGAN model integration
- ✅ 2x and 4x upscaling options
- ✅ Face enhancement support
- ✅ Batch upscaling capability

### Model Management

- ✅ Automatic GGUF model scanning
- ✅ Model loading and unloading
- ✅ Model switching without restart
- ✅ Model usage statistics
- ✅ Model metadata display

### History & Gallery

- ✅ Automatic generation history saving
- ✅ Virtual scrolling for smooth browsing (1000+ images)
- ✅ Search and filter functionality
- ✅ Star rating system (1-5 stars)
- ✅ Favorite management
- ✅ Batch operations (select, export, delete)
- ✅ PNG Info reading and writing

### Efficiency Tools

- ✅ Preset management with built-in style templates
- ✅ Custom preset creation and saving
- ✅ Queue system with priority scheduling
- ✅ Pause/resume queue operations
- ✅ Drag-and-drop queue reordering
- ✅ Global keyboard shortcuts
- ✅ Batch processing support

### Advanced Features

- ✅ Real-time resource monitoring (CPU/Memory/GPU)
- ✅ Image editor (crop, rotate, scale, flip)
- ✅ Generation parameter embedding in PNG metadata
- ✅ Real-time preview during generation
- ✅ Task progress tracking
- ✅ Error handling and recovery

### Desktop Application (Tauri)

- ✅ Native macOS application packaging
- ✅ DMG installer
- ✅ System tray support
- ✅ Native file dialogs
- ✅ Menu bar integration

### UI/UX

- ✅ Dark/Light theme toggle
- ✅ Responsive layout design
- ✅ Accessibility improvements (ARIA, keyboard navigation)
- ✅ Smooth animations and transitions
- ✅ Modern, clean interface design

---

## 🧪 Testing Status

### Tested Scenarios

✅ **Core Workflows**:
- Text-to-image generation with various prompts
- Image-to-image with different denoising strengths
- Basic inpainting operations
- Model loading and switching
- History browsing and search

✅ **Performance**:
- Bundle size optimization (< 500KB gzip)
- Virtual scrolling with 1000+ images
- Memory management and OOM protection
- First screen load time < 2s

✅ **Code Quality**:
- Unit test coverage ~80%
- E2E tests for core flows
- ESLint and Prettier compliance
- TypeScript strict mode

### Limited/Untested Scenarios

⚠️ **Model Compatibility**:
- Only tested with select GGUF models
- Some models may have compatibility issues
- Large models (>4GB) need more testing
- Quantization levels not fully tested

⚠️ **Advanced Features**:
- ControlNet integration (in development)
- PhotoMaker functionality (experimental)
- Advanced sampling parameters (SLG, etc.)
- Complex batch operations
- Edge cases in queue management

⚠️ **Platform Limitations**:
- ❌ Windows support - Not implemented
- ❌ Linux support - Not implemented
- ❌ Intel Mac - Minimal testing
- ⚠️ macOS versions < 13.0 - Limited testing

⚠️ **Hardware Variations**:
- Tested primarily on M1 with 16GB RAM
- M2/M3 chips - Expected to work but less tested
- 8GB RAM systems - May experience memory pressure
- External GPU configurations - Not tested

---

## 🐛 Known Issues

### Critical Issues

None currently known (please report if found!)

### Major Issues

1. **DMG Code Signing Warning**
   - Issue: DMG not notarized by Apple
   - Impact: First launch requires manual confirmation
   - Workaround: Right-click → Open → Still Open
   - Priority: Medium
   - Planned Fix: v0.2.0 (Apple Developer Program enrollment needed)

2. **Initial Model Loading Time**
   - Issue: First model load takes 30-60 seconds
   - Impact: Slow startup experience
   - Workaround: Subsequent loads are faster due to caching
   - Priority: Low
   - Planned Fix: Optimization in v0.2.0

### Minor Issues

3. **Memory Usage with Large Models**
   - Issue: Large models (>4GB) may cause high memory usage
   - Impact: Potential slowdowns on 8GB systems
   - Workaround: Use quantized models (q4_k_m, q5_k_m)
   - Priority: Medium
   - Status: Monitoring

4. **Preview Image Quality**
   - Issue: Real-time preview images may be lower quality
   - Impact: Preview doesn't match final output exactly
   - Workaround: Wait for final generation
   - Priority: Low
   - Status: Known limitation of streaming approach

5. **Browser Cache Issues**
   - Issue: Occasionally need to clear browser cache after updates
   - Impact: Old UI may persist
   - Workaround: Hard refresh (Cmd+Shift+R)
   - Priority: Low
   - Status: Will improve with service worker in future

### Beta-Specific Issues

6. **API Instability**
   - Issue: API endpoints may change between beta versions
   - Impact: Custom integrations may break
   - Workaround: Check CHANGELOG before updating
   - Priority: N/A (expected in beta)

7. **Documentation Gaps**
   - Issue: Some advanced features lack detailed documentation
   - Impact: Users may not discover all capabilities
   - Workaround: Explore UI and check source code
   - Priority: Medium
   - Status: Being improved continuously

---

## 💻 System Requirements

### Minimum Requirements

- **OS**: macOS 12.0 (Monterey) or later
- **Hardware**: Apple Silicon Mac (M1/M2/M3 series) - **Required**
- **RAM**: 8GB (may experience limitations)
- **Storage**: 2GB free space (plus model files)
- **Dependencies**:
  - Bun 1.0+
  - stable-diffusion.cpp v1.8.0+
  - Xcode Command Line Tools (for building from source)

### Recommended Requirements

- **OS**: macOS 13.0 (Ventura) or later
- **Hardware**: Apple M1 Pro/Max or newer
- **RAM**: 16GB or more
- **Storage**: 10GB+ free space (for multiple models)
- **Models**: Quantized GGUF models (q4_k_m or q5_k_m)

### Not Supported

- ❌ Intel Mac (minimal testing, may work but unsupported)
- ❌ Windows (planned for v0.3.0+)
- ❌ Linux (planned for v0.3.0+)
- ❌ iOS/iPadOS (not planned)

---

## 📥 Installation Options

### Option 1: Run from Source (Recommended for Beta)

```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/StableDiffusionCppWebUI.git
cd StableDiffusionCppWebUI

# Install dependencies
bun install

# Start development server
bun run dev

# Access at http://localhost:5173
```

**Advantages**:
- Always latest version
- Easy to update (`git pull`)
- Can contribute back easily
- Full debugging capabilities

### Option 2: Build Desktop App

```bash
# Build Tauri application
bun run build:tauri

# DMG installer will be at:
# src-tauri/target/release/bundle/dmg/

# Or app bundle at:
# src-tauri/target/release/bundle/macos/
```

**Note**: DMG is not notarized. First launch requires:
1. Right-click on app
2. Select "Open"
3. Click "Still Open" in warning dialog

### Option 3: Download Pre-built (Future)

Pre-built binaries will be available in GitHub Releases starting from v0.2.0.

---

## 🧪 Testing Recommendations

### For Best Experience

1. **Use Quantized Models**
   - Recommended: `q4_k_m` or `q5_k_m` quantization
   - Avoid: Full precision models unless you have 32GB+ RAM

2. **Start with Simple Prompts**
   - Test basic functionality first
   - Gradually try complex prompts and parameters

3. **Monitor System Resources**
   - Keep Activity Monitor open initially
   - Watch for memory pressure warnings

4. **Test Different Scenarios**
   - Try txt2img, img2img, inpainting separately
   - Test with different aspect ratios
   - Try batch generation (small batches first)

### Reporting Issues

When reporting bugs, please include:

1. **System Information**
   ```
   macOS version: [e.g., 14.0]
   Hardware: [e.g., M1, 16GB RAM]
   ```

2. **Application Version**
   ```
   Version: v0.1.0-beta
   Build method: [from source / DMG]
   ```

3. **Model Information**
   ```
   Model name: [e.g., sd-v1-5-q4_k_m.gguf]
   Model size: [e.g., 4.2GB]
   ```

4. **Steps to Reproduce**
   - Detailed steps
   - Expected vs actual behavior
   - Screenshots if applicable

5. **Logs**
   - Browser console logs (F12 → Console)
   - Server logs (terminal output)
   - Any error messages

---

## 🔮 Roadmap

### v0.1.x (Current Beta Series)

**v0.1.1** (Planned: 2 weeks)
- Bug fixes from community reports
- Performance optimizations
- Documentation improvements

**v0.1.2** (Planned: 4 weeks)
- Additional model compatibility testing
- Enhanced error messages
- UI polish and refinements

### v0.2.0 (Next Minor Release)

**Target**: 6-8 weeks

- Expanded model testing and compatibility list
- Performance improvements for large models
- Apple notarization for DMG (if possible)
- Enhanced queue management
- Better mobile responsiveness
- Improved accessibility

### v0.3.0 (Cross-Platform Exploration)

**Target**: 12-16 weeks

- Experimental Windows support
- Experimental Linux support
- Platform-specific optimizations
- Cross-platform testing framework

### v1.0.0 (Stable Release)

**Target**: 6 months

- Comprehensive testing across platforms
- Stable API guarantees
- Complete documentation
- Production-ready quality
- Long-term support commitment

---

## 🤝 How to Contribute

We welcome all forms of contributions during the beta phase!

### Report Bugs
- Use the [Bug Report Template](.github/ISSUE_TEMPLATE/bug_report.md)
- Include detailed reproduction steps
- Attach logs and screenshots

### Suggest Features
- Use the [Feature Request Template](.github/ISSUE_TEMPLATE/feature_request.md)
- Explain the use case clearly
- Discuss priority and impact

### Submit Code
- Read [CONTRIBUTING.md](CONTRIBUTING.md)
- Follow coding standards
- Add tests for new features
- Update documentation

### Test on Different Configurations
- Test with different GGUF models
- Try various macOS versions
- Report compatibility results
- Help identify edge cases

### Improve Documentation
- Fix typos and errors
- Add examples and tutorials
- Translate to other languages
- Create video guides

---

## 📚 Documentation

- [README.md](../README.md) - Project overview and quick start
- [User Manual](用户手册.md) - Detailed usage guide
- [Architecture Design](架构设计文档.md) - Technical architecture
- [Contributing Guide](../CONTRIBUTING.md) - Development guidelines
- [Project Standards](项目开发规范.md) - Coding conventions
- [CHANGELOG.md](../CHANGELOG.md) - Complete version history

---

## 🙏 Acknowledgments

### Beta Testers
Thank you to all early adopters who are helping us test and improve this project!

### Open Source Projects
- [stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp) - Core AI engine
- [Tauri](https://tauri.app/) - Desktop application framework
- [React](https://react.dev/) - UI library
- [Bun](https://bun.sh/) - Fast JavaScript runtime
- [Hono](https://hono.dev/) - Web framework
- And many more...

---

## 📞 Support & Contact

### Getting Help

1. **Check Documentation**: Browse the docs listed above
2. **Search Issues**: Look for similar problems in [GitHub Issues](https://github.com/YOUR_USERNAME/StableDiffusionCppWebUI/issues)
3. **Create New Issue**: Use appropriate template
4. **Discussions**: Join [GitHub Discussions](https://github.com/YOUR_USERNAME/StableDiffusionCppWebUI/discussions) (when enabled)

### Contact

- **GitHub Issues**: Primary support channel
- **Email**: [your-email@example.com] (for security issues only)
- **Twitter**: [@YourHandle] (for announcements)

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](../LICENSE) file for details.

---

## ⚖️ Disclaimer

> This software is provided "as is" without warranty of any kind. Use at your own risk.
> 
> As a beta release, this software may contain bugs, security vulnerabilities, or other issues. It is not recommended for production use or critical applications.
> 
> The developers are not responsible for any damages, data loss, or other issues arising from the use of this software.

---

**Thank you for trying SD WebUI Beta!** 🎨

Your feedback is invaluable in helping us create a better product. Please don't hesitate to share your thoughts, report issues, or contribute code.

Happy generating! ✨
