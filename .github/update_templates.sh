#!/bin/bash

set -e

# Make sure the paths we reference are relative to this script
cd "${BASH_SOURCE%/*}" || exit

export OWN_VERSION=$(node -e "console.log(require('../package.json').version)")

if [ -z "$GITHUB_TOKEN" ]; then
	echo "::warning::The secret TEMPLATE_REPO_TOKEN is not set, skipping the update of ioBroker.example"
	exit 0
fi

# Clone the template repo
rm -rf ioBroker.template
git clone https://github.com/ioBroker/ioBroker.example ioBroker.template

# Create all templates
node --require tsx/cjs create_templates.ts

# Commit the changes
cd ioBroker.template
git config --global user.email "41898282+github-actions[bot]@users.noreply.github.com"
git config --global user.name "github-actions[bot]"
git remote set-url origin "https://x-access-token:${GITHUB_TOKEN}@github.com/ioBroker/ioBroker.example.git"
# Create a new branch for these changes, so the PR creation succeeds later
export BRANCH_NAME="update-templates-to-$OWN_VERSION"
git checkout -b $BRANCH_NAME
git add -A
git commit -m "Update templates to creator version v$OWN_VERSION" || NO_UPDATE=true
if [ "$NO_UPDATE" = "true" ]; then
	echo "Nothing to update"
	exit 0
fi
git push -u origin $BRANCH_NAME

# Create PR in the ioBroker repo
cd ..
node --require tsx/cjs create_pullrequest.ts
