name: ✨ Feature Request
description: Suggest an idea for this project
title: "[Feature]: "
labels: ["enhancement"]
body:
  - type: markdown
    attributes:
      value: |
        Thanks for taking the time to suggest a new feature!
        
        > 💡 **Note**: This is a beta release. We're actively collecting feedback for future versions.
        
  - type: checkboxes
    id: prerequisites
    attributes:
      label: Prerequisites
      description: Please ensure you have completed these steps
      options:
        - label: I have searched existing issues to avoid duplicates
          required: true
        - label: This feature aligns with the project's goals (AI image generation UI)
          required: false
        
  - type: textarea
    id: problem
    attributes:
      label: Problem Statement
      description: Is your feature request related to a problem? Please describe
      placeholder: I'm always frustrated when...
    validations:
      required: true
      
  - type: textarea
    id: solution
    attributes:
      label: Proposed Solution
      description: Describe the solution you'd like
      placeholder: It would be great if...
    validations:
      required: true
      
  - type: textarea
    id: alternatives
    attributes:
      label: Alternatives Considered
      description: Describe alternative solutions or features you've considered
      
  - type: textarea
    id: use-case
    attributes:
      label: Use Case
      description: How would this feature be used? Provide specific examples
      placeholder: |
        Example scenario:
        1. User wants to...
        2. Currently they need to...
        3. With this feature, they could...
      
  - type: dropdown
    id: priority
    attributes:
      label: Priority
      description: How important is this feature to you?
      options:
        - Low - Nice to have
        - Medium - Would improve workflow
        - High - Significantly impacts usability
        - Critical - Blocks my usage
    validations:
      required: true
      
  - type: dropdown
    id: platform
    attributes:
      label: Platform Relevance
      description: Which platforms should this feature support?
      options:
        - macOS Apple Silicon only (current)
        - All platforms (future cross-platform support)
        - Not sure / Doesn't matter
    validations:
      required: true
      
  - type: textarea
    id: mockups
    attributes:
      label: Mockups or Examples
      description: If applicable, add mockups, sketches, or examples from other applications
      
  - type: textarea
    id: additional
    attributes:
      label: Additional Context
      description: Add any other context, screenshots, or references about the feature request here
