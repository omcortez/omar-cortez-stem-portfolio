"""Validate custom, reviewed Shorts scripts before any video is rendered."""
from __future__ import annotations

import ast
import json
import re

FIELDS = {
    "title": 100, "hook": 55, "lesson": 60, "intro": 130,
    "narration": 1150, "practice": 100, "outro": 260, "description": 1000,
}
REQUIRED = {"id", "hash", "commands", *FIELDS}
MAPS = {"#program-1", "#program-2", "#program-3", "#program-4", "#skills-auto"}
CALLS = {"print", "range", "abs", "round", "min", "max", "int", "float", "len"}
DRONE_METHODS = {
    "takeoff", "land", "hover", "move", "speed_change", "headless_change",
    "drone_buzzer", "controller_buzzer", "drone_LED_off",
}
STATEMENTS = (
    ast.Module, ast.Expr, ast.Call, ast.Attribute, ast.Name, ast.Constant, ast.keyword,
    ast.Assign, ast.AugAssign, ast.If, ast.For, ast.Break, ast.Continue,
    ast.BinOp, ast.UnaryOp, ast.BoolOp, ast.Compare, ast.Tuple, ast.List,
    ast.Subscript, ast.Slice, ast.JoinedStr, ast.FormattedValue,
    ast.operator, ast.unaryop, ast.boolop, ast.cmpop, ast.expr_context,
)


def validate_commands(commands):
    if not isinstance(commands, list) or not 1 <= len(commands) <= 35:
        raise ValueError("Python commands must contain 1 to 35 lines.")
    if any(not isinstance(line, str) or "\n" in line or "\r" in line or len(line) > 100 for line in commands):
        raise ValueError("Each Python command line must be text, at most 100 characters.")
    code = "\n".join(commands)
    try:
        tree = ast.parse(code)
        compile(tree, "<approved flight>", "exec")
    except (SyntaxError, ValueError) as exc:
        raise ValueError(f"Check your Python commands: {exc}") from exc
    nodes = list(ast.walk(tree))
    if len(nodes) > 500:
        raise ValueError("Keep a Short demonstration under 500 Python syntax nodes.")
    takeoff = land = False
    for node in nodes:
        if not isinstance(node, STATEMENTS):
            raise ValueError(f"Unsupported construct for this Short: {type(node).__name__}. Use drone calls, variables, if, and bounded for loops.")
        if isinstance(node, ast.Name) and node.id.startswith("_"):
            raise ValueError("Private or system Python names are not allowed.")
        if isinstance(node, ast.Name) and node.id == "drone" and isinstance(node.ctx, ast.Store):
            raise ValueError("The simulator supplies the drone object; do not reassign it.")
        if isinstance(node, ast.Attribute):
            if not isinstance(node.value, ast.Name) or node.value.id != "drone" or node.attr.startswith("_"):
                raise ValueError("Only public drone methods may be accessed.")
            if not (node.attr in DRONE_METHODS or node.attr.startswith(("get_", "set_", "move_", "turn_", "sim_"))):
                raise ValueError(f"Unsupported drone method: {node.attr}")
        if isinstance(node, ast.Call):
            if isinstance(node.func, ast.Name) and node.func.id in CALLS:
                pass
            elif isinstance(node.func, ast.Attribute) and isinstance(node.func.value, ast.Name) and node.func.value.id == "drone":
                takeoff |= node.func.attr == "takeoff"
                land |= node.func.attr == "land"
            else:
                raise ValueError("Use drone methods or approved Python helpers such as print and range.")
        if isinstance(node, ast.For):
            if not (isinstance(node.iter, ast.Call) and isinstance(node.iter.func, ast.Name) and node.iter.func.id == "range"
                    and not node.iter.keywords and 1 <= len(node.iter.args) <= 3
                    and all(isinstance(a, ast.Constant) and type(a.value) is int for a in node.iter.args)):
                raise ValueError("Use for loops with a literal range, for example range(4).")
            try:
                if len(range(*(a.value for a in node.iter.args))) > 20:
                    raise ValueError("Each for loop must have at most 20 iterations.")
            except (ValueError, OverflowError) as exc:
                raise ValueError("Use a valid range of at most 20 iterations.") from exc
    if not (takeoff and land):
        raise ValueError("Include drone.takeoff() and drone.land() in the demonstration.")
    return commands


def validate_episode(episode):
    if not isinstance(episode, dict) or set(episode) != REQUIRED:
        raise ValueError("The script must contain exactly: " + ", ".join(sorted(REQUIRED)))
    if not isinstance(episode["id"], str) or not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,62}", episode["id"]):
        raise ValueError("Episode ID must contain only lowercase letters, numbers, and hyphens (maximum 63).")
    if episode["hash"] not in MAPS:
        raise ValueError("Choose a supported programming field or Fast Track 25-point route.")
    result = {"id": episode["id"], "hash": episode["hash"], "commands": validate_commands(episode["commands"])}
    for field, limit in FIELDS.items():
        value = episode[field]
        if not isinstance(value, str):
            raise ValueError(f"{field} must be text.")
        value = " ".join(value.split())
        if not 1 <= len(value) <= limit or any(ord(c) < 32 for c in value):
            raise ValueError(f"{field} must be between 1 and {limit} characters.")
        result[field] = value
    words = sum(len(result[f].split()) for f in ("intro", "narration", "outro"))
    if words > 140:
        raise ValueError("Keep the spoken script under 140 words for the Short.")
    return result


def parse_custom(text):
    if not text or len(text.encode("utf-8")) > 16000:
        raise ValueError("Paste the approved, one-line JSON script (maximum 16 KB).")
    try:
        return validate_episode(json.loads(text))
    except json.JSONDecodeError as exc:
        raise ValueError("The custom script must be valid JSON copied from the Video Planner.") from exc
