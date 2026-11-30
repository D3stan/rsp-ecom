import json
import os
import subprocess
import unittest
from pathlib import Path

GUARD = Path(__file__).resolve().parent.parent / ".claude" / "hooks" / "autofix_guard.py"


def run_guard(tool_name, tool_input, remote=True):
    env = {**os.environ, "CLAUDE_CODE_REMOTE": "true" if remote else ""}
    payload = json.dumps({"tool_name": tool_name, "tool_input": tool_input})
    return subprocess.run(["python3", str(GUARD)], input=payload, text=True, capture_output=True, env=env)


class AutofixGuardTest(unittest.TestCase):
    def assert_allowed(self, tool_name, tool_input):
        self.assertEqual(run_guard(tool_name, tool_input).returncode, 0, tool_input)

    def assert_blocked(self, tool_name, tool_input):
        self.assertEqual(run_guard(tool_name, tool_input).returncode, 2, tool_input)

    def test_allows_normal_work(self):
        for command in (
            "git push -u origin claude/sentry-123",
            "git push origin HEAD:claude/sentry-123",
            "git push origin claude/x:claude/main-backup",
            "grep -r merge resources/js/merge",
            "git merge origin/sandbox",
            "gh api repos/D3stan/rsp-ecom/pulls -f base=sandbox -f head=claude/sentry-1 -f title=fix",
        ):
            with self.subTest(command=command):
                self.assert_allowed("Bash", {"command": command})

    def test_blocks_push_to_protected_branches(self):
        for command in (
            "git push origin main",
            "git push",
            "git push origin HEAD:sandbox",
            "git push origin claude/x:main",
            "git push origin claude/x:+main",
            "git push origin claude/a:\"main\"",
            "git push origin claude/x:refs/heads/Main",
            "git -C . push origin claude/x:main",
            "git -c x=y push origin main",
            "B=main; git push origin claude/x:$B",
        ):
            with self.subTest(command=command):
                self.assert_blocked("Bash", {"command": command})

    def test_blocks_merges_and_ref_writes(self):
        for command in (
            "gh pr merge 12 --squash",
            "gh pr review 12 --approve",
            "gh api -X PUT repos/D3stan/rsp-ecom/pulls/12/merge",
            "gh api -X PUT repos/D3stan/rsp-ecom/pulls/12/merg\"\"e",
            "gh api -X POST repos/D3stan/rsp-ecom/merges -f base=main",
            "gh api -X PATCH repos/D3stan/rsp-ecom/git/refs/heads/main -f sha=abc",
            "curl -X PUT https://api.github.com/repos/x/y/pulls/1/merge",
        ):
            with self.subTest(command=command):
                self.assert_blocked("Bash", {"command": command})

    def test_blocks_tool_merges_and_writes_to_protected_branches(self):
        self.assert_blocked("mcp__github__merge_pull_request", {"pull_number": 1})
        self.assert_blocked("mcp__github__create_or_update_file", {"branch": "Main"})
        self.assert_blocked("github_update_ref", {"ref": "heads/main"})
        self.assert_allowed("mcp__github__create_pull_request", {"base": "sandbox", "head": "claude/sentry-1"})

    def test_inert_outside_cloud_sessions(self):
        self.assertEqual(run_guard("Bash", {"command": "git push origin main"}, remote=False).returncode, 0)


if __name__ == "__main__":
    unittest.main()
