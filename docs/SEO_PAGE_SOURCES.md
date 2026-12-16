# Nguồn nhu cầu & thông số cho trang SEO

## /github-mcp-server-token-cost/ (thêm 16/12/2026)
Từ khóa: "github mcp server token cost", "github mcp server tokens / context window", "github mcp toolsets", "github mcp read-only".

Nhu cầu thật (nguồn công khai):
- github/github-mcp-server issue #142 (24 bình luận): list_commits đẩy lượt gọi sau >64k token, lỗi 429 TPM — https://github.com/github/github-mcp-server/issues/142
- PR #1159 (maintainer, merged 09/2025): "102 tools consuming 64.6k tokens by default" → default toolsets 52 tools / 30.3k tokens (−53%) — https://github.com/github/github-mcp-server/pull/1159
- Issue #1306 "Add optional jq field to every MCP tool" (giảm kết quả trả về) — https://github.com/github/github-mcp-server/issues/1306
- Reddit (qua tìm kiếm web site:reddit.com, không đăng nhập):
  - r/mcp 07/12/2026 "Measured Turn-1 schema bloat across 15 public MCP servers (GitHub hits 23.9k tokens with all toolsets)" — https://www.reddit.com/r/mcp/comments/1yf2k7z/
  - r/mcp 04/12/2026 "How do you stop Claude Code from burning 30k tokens on MCP tool definitions?" — https://www.reddit.com/r/mcp/comments/1ycocwk/
- Blog Unblocked 15/05/2026 "The 55,000-Token Problem With the GitHub MCP Server" — https://getunblocked.com/blog/github-mcp-token-cost/
- DEV 13/12/2026 "Too many MCP tools eating your context window?" — https://dev.to/mikao_zhao_8253a39fc2a76c/too-many-mcp-tools-eating-your-context-window-4-fixes-that-actually-work-oac

Thông số kỹ thuật (chỉ trích tài liệu chính thức, kiểm 16/12/2026):
- Cờ/header: --toolsets / GITHUB_TOOLSETS / X-MCP-Toolsets / /x/{toolset}; --tools / GITHUB_TOOLS / X-MCP-Tools; --exclude-tools / GITHUB_EXCLUDE_TOOLS / X-MCP-Exclude-Tools; --read-only / GITHUB_READ_ONLY / X-MCP-Readonly / /readonly; default toolsets = context, issues, pull_requests, repos, users; read-only ưu tiên cao nhất; excluded ưu tiên hơn toolsets/tools — https://github.com/github/github-mcp-server/blob/main/docs/server-configuration.md
- Toolset đặc biệt `all` — https://github.com/github/github-mcp-server#available-toolsets
- Không nêu --dynamic-toolsets vì README/docs hiện tại không còn ghi.
- Preset máy tính 1 × 52 × 583 = 30.316 token ≈ 30,3k (suy ra từ số đo PR #1159, có ghi rõ trên trang).
