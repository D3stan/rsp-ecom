#!/usr/bin/env python3
"""PreToolUse guard for unattended cloud runs (Sentry autofix routine).

Cloud runs act as the repo owner, whose account can merge PRs. This blocks the obvious
ways an injected instruction would reach `main`/`sandbox` (both deploy on push). It is
defence in depth, not a boundary: shell pattern checks can be evaded (a Python script
can push), so the rulesets and the human merge stay the real brakes.
Only active when CLAUDE_CODE_REMOTE=true, so local sessions are unaffected.
"""
import json
import os
import re
import sys

PROTECTED = ("main", "sandbox")
PROTECTED_REF = re.compile(r"(^|[\s:+/])(main|sandbox)(?=$|[\s;&|)])")
BLOCKED_COMMANDS = (
    (re.compile(r"\bgh\s+pr\s+(merge|review)\b"), "merging or approving PRs is for a human"),
    (re.compile(r"/pulls/\d+/merge\b|\brepos/\S+/merges\b"), "merging is for a human"),
    (re.compile(r"/git/refs\b"), "no direct ref updates"),
    (re.compile(r"\b(curl|wget|http)\b.*api\.github\.com"), "use git and the GitHub tools, not raw API calls"),
)


def block(reason):
    print(f"autofix guard: {reason}", file=sys.stderr)
    sys.exit(2)


def normalise(text):
    return re.sub(r"[\"'\\]", "", str(text)).lower()


def check_bash(command):
    command = normalise(command)
    for pattern, reason in BLOCKED_COMMANDS:
        if pattern.search(command):
            block(reason)
    for push in re.findall(r"\bgit\b[^;&|]*?\bpush\b[^;&|]*", command):
        if "claude/" not in push or "$" in push or PROTECTED_REF.search(push):
            block("push only to claude/* branches, written out literally")


def check_tool(tool_name, tool_input):
    if "merge" in tool_name.lower():
        block("merging is for a human")
    for key in ("branch", "ref", "head"):
        value = re.sub(r"^(refs/)?(heads/)?", "", normalise(tool_input.get(key, "")))
        if value in PROTECTED:
            block(f"no writes to {value}")


def main():
    if os.environ.get("CLAUDE_CODE_REMOTE") != "true":
        return
    event = json.load(sys.stdin)
    tool_name = event.get("tool_name", "")
    tool_input = event.get("tool_input") or {}
    if tool_name == "Bash":
        check_bash(tool_input.get("command", ""))
    elif isinstance(tool_input, dict):
        check_tool(tool_name, tool_input)


if __name__ == "__main__":
    main()
