"""A minimal Claude agent with read_file / write_file tools.

Usage:
    uv run main.py "Read pyproject.toml and tell me what dependencies are pinned"
    uv run main.py                # drops into an interactive prompt
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

import anthropic
from dotenv import load_dotenv

load_dotenv()

MODEL = "claude-opus-4-7"
MAX_TOKENS = 16000
MAX_ITERATIONS = 20

# Sandbox the agent to a workspace dir so it can't wander into system files.
WORKSPACE = Path(__file__).parent / "workspace"
WORKSPACE.mkdir(exist_ok=True)


def resolve_in_workspace(user_path: str) -> Path:
    candidate = (WORKSPACE / user_path).resolve()
    if not candidate.is_relative_to(WORKSPACE.resolve()):
        raise ValueError(f"Path escapes workspace: {user_path}")
    return candidate


def read_file(path: str) -> str:
    return resolve_in_workspace(path).read_text(encoding="utf-8")


def write_file(path: str, content: str) -> str:
    target = resolve_in_workspace(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content, encoding="utf-8")
    return f"Wrote {len(content)} chars to {target.relative_to(WORKSPACE)}"


TOOLS: list[anthropic.types.ToolParam] = [
    {
        "name": "read_file",
        "description": (
            "Read a UTF-8 text file from the agent's workspace. "
            "Paths are relative to the workspace root."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "path": {"type": "string", "description": "Relative path within the workspace"}
            },
            "required": ["path"],
        },
    },
    {
        "name": "write_file",
        "description": (
            "Write UTF-8 text to a file in the workspace. Overwrites if the file exists; "
            "creates parent directories as needed."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "path": {"type": "string", "description": "Relative path within the workspace"},
                "content": {"type": "string", "description": "File contents to write"},
            },
            "required": ["path", "content"],
        },
    },
]


def dispatch_tool(name: str, tool_input: dict) -> tuple[str, bool]:
    try:
        if name == "read_file":
            return read_file(**tool_input), False
        if name == "write_file":
            return write_file(**tool_input), False
        return f"Unknown tool: {name}", True
    except Exception as exc:
        return f"{type(exc).__name__}: {exc}", True


def run(user_input: str) -> None:
    client = anthropic.Anthropic()
    messages: list[anthropic.types.MessageParam] = [
        {"role": "user", "content": user_input}
    ]

    for _ in range(MAX_ITERATIONS):
        response = client.messages.create(
            model=MODEL,
            max_tokens=MAX_TOKENS,
            system=(
                "You are a concise coding agent. Use read_file and write_file to "
                f"work inside the workspace directory. Available at: {WORKSPACE}"
            ),
            tools=TOOLS,
            messages=messages,
        )

        for block in response.content:
            if block.type == "text" and block.text.strip():
                print(f"\n{block.text}")
            elif block.type == "tool_use":
                print(f"\n[tool] {block.name}({block.input})")

        if response.stop_reason == "end_turn":
            return

        messages.append({"role": "assistant", "content": response.content})

        tool_results = []
        for block in response.content:
            if block.type == "tool_use":
                result, is_error = dispatch_tool(block.name, block.input)
                print(f"[result] {result[:200]}{'...' if len(result) > 200 else ''}")
                tool_results.append(
                    {
                        "type": "tool_result",
                        "tool_use_id": block.id,
                        "content": result,
                        "is_error": is_error,
                    }
                )

        if not tool_results:
            return
        messages.append({"role": "user", "content": tool_results})

    print(f"\n[stopped: hit {MAX_ITERATIONS}-iteration cap]")


def main() -> None:
    if not os.environ.get("ANTHROPIC_API_KEY"):
        sys.exit("ANTHROPIC_API_KEY is not set.")

    if len(sys.argv) > 1:
        run(" ".join(sys.argv[1:]))
        return

    print(f"stride-agent - workspace: {WORKSPACE}")
    print("Ctrl+C or empty line to quit.\n")
    while True:
        try:
            prompt = input("> ").strip()
        except (EOFError, KeyboardInterrupt):
            print()
            return
        if not prompt:
            return
        run(prompt)


if __name__ == "__main__":
    main()
