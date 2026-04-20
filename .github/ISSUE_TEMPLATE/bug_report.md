name: 🐛 Bug Report
description: Create a report to help us improve
title: "[Bug]: "
labels: ["bug"]
body:
  - type: markdown
    attributes:
      value: |
        Thanks for taking the time to fill out this bug report!
        
        > ⚠️ **Note**: This is a beta release. Please ensure you're using the latest version before reporting.
        
  - type: checkboxes
    id: prerequisites
    attributes:
      label: Prerequisites
      description: Please ensure you have completed these steps
      options:
        - label: I have searched existing issues to avoid duplicates
          required: true
        - label: I am using the latest beta version
          required: true
        - label: I am running on macOS Apple Silicon (M1/M2/M3)
          required: true
        
  - type: textarea
    id: description
    attributes:
      label: Bug Description
      description: A clear and concise description of what the bug is
      placeholder: What happened?
    validations:
      required: true
      
  - type: textarea
    id: reproduction
    attributes:
      label: Steps to Reproduce
      description: Steps to reproduce the behavior
      placeholder: |
        1. Go to '...'
        2. Click on '....'
        3. Scroll down to '....'
        4. See error
    validations:
      required: true
      
  - type: textarea
    id: expected
    attributes:
      label: Expected Behavior
      description: What you expected to happen
    validations:
      required: true
      
  - type: textarea
    id: actual
    attributes:
      label: Actual Behavior
      description: What actually happened
    validations:
      required: true
      
  - type: input
    id: os
    attributes:
      label: Operating System
      description: macOS version and hardware details
      placeholder: macOS 14.0, Apple M1, 16GB RAM
    validations:
      required: true
      
  - type: input
    id: version
    attributes:
      label: Application Version
      placeholder: v0.1.0-beta
    validations:
      required: true
      
  - type: input
    id: model
    attributes:
      label: Model Used
      description: Which GGUF model were you using?
      placeholder: e.g., sd-v1-5-q4_k_m.gguf
      
  - type: textarea
    id: logs
    attributes:
      label: Relevant Log Output
      description: Please copy and paste any relevant log output from the console or server logs
      render: shell
      
  - type: textarea
    id: screenshots
    attributes:
      label: Screenshots
      description: If applicable, add screenshots to help explain your problem
      
  - type: dropdown
    id: severity
    attributes:
      label: Severity
      description: How severe is this issue?
      options:
        - Low - Minor inconvenience
        - Medium - Affects workflow but has workaround
        - High - Major functionality broken
        - Critical - Application crashes or data loss
    validations:
      required: true
      
  - type: textarea
    id: additional
    attributes:
      label: Additional Context
      description: Add any other context about the problem here (e.g., specific settings, prompt used, etc.)
