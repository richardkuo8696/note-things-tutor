#!/bin/bash
# save.sh "說明" 科目/重點 科目 catalog … → 只交列出來的（不列就全部）； 重建索引、只提交 mixa/shelf、推到目前分支、備份到專案檔案（同時只能一個人存）
cd "$(dirname "$(readlink -f "$0")")/../../.." || exit 1
exec 9>/tmp/shelf-save.lock; flock 9
m=$1; shift; if [ $# = 0 ]; then git add mixa/shelf mixa/shelf.js; else for x in "$@"; do p=mixa/shelf/$x; [ -e "$p" ] || p=$p.json; git add "$p" || exit 1; done; fi
node mixa/shelf/tool/index.js || { git reset -q; exit 1; }
git add mixa/shelf/index.json mixa/shelf/PROGRESS.md; git diff --cached --quiet && { echo 沒有新東西; exit 0; }
git commit -q -m "教案庫：$m" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01MRVBX35tq1du3WfJkuNEdg" && for i in 1 2 3; do git push -q -u origin HEAD && break; sleep $((i*4)); done
git log --oneline -1; cp -r mixa/shelf/. /mnt/project-files/shelf/lib/ 2>/dev/null || { mkdir -p /mnt/project-files/shelf/lib; cp -r mixa/shelf/. /mnt/project-files/shelf/lib/; }
