#!/bin/bash
# save.sh "說明" → 重建索引、只提交 mixa/shelf、推到目前分支、備份到專案檔案（同時只能一個人存）
cd "$(dirname "$(readlink -f "$0")")/../../.." || exit 1
exec 9>/tmp/shelf-save.lock; flock 9
node mixa/shelf/tool/index.js || exit 1
git add mixa/shelf; git diff --cached --quiet && { echo 沒有新東西; exit 0; }
git commit -q -m "教案庫：$1" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01MRVBX35tq1du3WfJkuNEdg" && for i in 1 2 3; do git push -q -u origin HEAD && break; sleep $((i*4)); done
git log --oneline -1; cp -r mixa/shelf/. /mnt/project-files/shelf/lib/ 2>/dev/null || { mkdir -p /mnt/project-files/shelf/lib; cp -r mixa/shelf/. /mnt/project-files/shelf/lib/; }
