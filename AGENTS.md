# AGENTS.md

This repository's agent instructions live in `CLAUDE.md`. AGENTS.md is the
cross-tool open standard; CLAUDE.md is Claude Code's native file.

To keep a single source of truth, symlink instead of duplicating:

```bash
ln -sf CLAUDE.md AGENTS.md
```

If your tool (Codex, Cursor, Gemini CLI, etc.) reads AGENTS.md, it will follow
the same conventions as Claude Code. Do not maintain two divergent files.
