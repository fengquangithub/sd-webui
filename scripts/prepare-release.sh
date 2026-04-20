#!/bin/bash

# GitHub Release Preparation Script
# This script helps prepare the project for GitHub release

set -e  # Exit on error

echo "🚀 SD WebUI Beta Release Preparation"
echo "====================================="
echo ""

# Check if username is provided
if [ -z "$1" ]; then
    echo "❌ Error: GitHub username is required"
    echo ""
    echo "Usage: ./prepare-release.sh <your-github-username> [your-email]"
    echo ""
    echo "Example:"
    echo "  ./prepare-release.sh john-doe john@example.com"
    echo ""
    exit 1
fi

GITHUB_USERNAME=$1
EMAIL=${2:-""}

echo "📝 Configuration:"
echo "  GitHub Username: $GITHUB_USERNAME"
if [ -n "$EMAIL" ]; then
    echo "  Email: $EMAIL"
else
    echo "  Email: (not set, you'll need to update SECURITY.md manually)"
fi
echo ""

# Confirm before proceeding
read -p "❓ Continue with these settings? (y/n) " -n 1 -r
echo ""
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "❌ Aborted by user"
    exit 1
fi

echo ""
echo "🔄 Replacing placeholders..."

# Replace YOUR_USERNAME in README.md
if [[ "$OSTYPE" == "darwin"* ]]; then
    # macOS
    sed -i '' "s/YOUR_USERNAME/$GITHUB_USERNAME/g" README.md
    sed -i '' "s/YOUR_USERNAME/$GITHUB_USERNAME/g" doc/GITHUB_RELEASE_DRAFT.md
else
    # Linux
    sed -i "s/YOUR_USERNAME/$GITHUB_USERNAME/g" README.md
    sed -i "s/YOUR_USERNAME/$GITHUB_USERNAME/g" doc/GITHUB_RELEASE_DRAFT.md
fi

echo "  ✅ Updated README.md"
echo "  ✅ Updated doc/GITHUB_RELEASE_DRAFT.md"

# Update email in SECURITY.md if provided
if [ -n "$EMAIL" ]; then
    if [[ "$OSTYPE" == "darwin"* ]]; then
        sed -i '' "s/\[your-email@example\.com\]/$EMAIL/g" SECURITY.md
    else
        sed -i "s/\[your-email@example\.com\]/$EMAIL/g" SECURITY.md
    fi
    echo "  ✅ Updated SECURITY.md with email"
else
    echo "  ⚠️  SECURITY.md email not updated (provide email as second argument)"
fi

echo ""
echo "📦 Checking files..."

# Verify critical files exist
FILES=(
    "LICENSE"
    "SECURITY.md"
    ".gitattributes"
    ".github/ISSUE_TEMPLATE/bug_report.md"
    ".github/ISSUE_TEMPLATE/feature_request.md"
    ".github/PULL_REQUEST_TEMPLATE.md"
    ".github/workflows/ci.yml"
    "doc/RELEASE_NOTES_BETA.md"
    "doc/GITHUB_RELEASE_DRAFT.md"
    "doc/GITHUB_RELEASE_CHECKLIST.md"
)

ALL_EXIST=true
for file in "${FILES[@]}"; do
    if [ -f "$file" ]; then
        echo "  ✅ $file"
    else
        echo "  ❌ $file (missing!)"
        ALL_EXIST=false
    fi
done

if [ "$ALL_EXIST" = false ]; then
    echo ""
    echo "❌ Some required files are missing!"
    exit 1
fi

echo ""
echo "🔍 Checking for sensitive data..."

# Check for database files
DB_FILES=$(git ls-files | grep -E "\.(db|db-shm|db-wal)$" || true)
if [ -n "$DB_FILES" ]; then
    echo "  ⚠️  Warning: Database files found in git:"
    echo "$DB_FILES"
    echo "  Consider removing them before pushing"
else
    echo "  ✅ No database files tracked"
fi

# Check for .env files
ENV_FILES=$(git ls-files | grep -E "^\.env" || true)
if [ -n "$ENV_FILES" ]; then
    echo "  ⚠️  Warning: Environment files found in git:"
    echo "$ENV_FILES"
else
    echo "  ✅ No .env files tracked"
fi

echo ""
echo "📊 Git status:"
git status --short

echo ""
echo "✅ Preparation complete!"
echo ""
echo "📋 Next steps:"
echo "  1. Review the changes: git diff"
echo "  2. Commit the changes:"
echo "     git add ."
echo '     git commit -m "chore: prepare for beta release on GitHub"'
echo ""
echo "  3. Create GitHub repository at:"
echo "     https://github.com/new"
echo ""
echo "  4. Add remote and push:"
echo "     git remote add origin https://github.com/$GITHUB_USERNAME/StableDiffusionCppWebUI.git"
echo "     git branch -M main"
echo "     git push -u origin main"
echo ""
echo "  5. Create and push tag:"
echo '     git tag -a v0.1.0-beta -m "Beta release"'
echo "     git push origin v0.1.0-beta"
echo ""
echo "  6. Create Release on GitHub using doc/GITHUB_RELEASE_DRAFT.md"
echo ""
echo "📖 For detailed instructions, see: doc/GITHUB_RELEASE_CHECKLIST.md"
echo ""
echo "Good luck with your release! 🎉"
