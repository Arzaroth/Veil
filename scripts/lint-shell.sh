#!/usr/bin/env bash
set -euo pipefail
shopt -s globstar nullglob
shellcheck omarchy/arzaroth.veil/bin/snapshot omarchy/arzaroth.veil/poster.sh scripts/*.sh tests/**/*.sh \
    .repo/{lint,scan,test} mise-tasks/{audit,check,gate}
