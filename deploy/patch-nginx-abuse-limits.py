#!/usr/bin/env python3
"""Chèn hạn mức vào vhost đang proxy về NanoAI Node (:3000). Không đụng site 188."""
from __future__ import annotations

import sys
from pathlib import Path

GUARD = "include /etc/nginx/snippets/nanoai-abuse-guard.inc;"
STATUS = "include /etc/nginx/snippets/nanoai-abuse-status.inc;"
PROXY_MARKS = ("127.0.0.1:3000", "nanoai_next")
REAL_IP_OLD = "proxy_set_header X-Real-IP $remote_addr;"
REAL_IP_NEW = "proxy_set_header X-Real-IP $nanoai_client_ip;"


def should_patch(path: Path, text: str) -> bool:
    name = path.name.lower()
    if "188" in name:
        return False
    return any(mark in text for mark in PROXY_MARKS) or "nanoai-shop-locations.inc" in text


def find_blocks(text: str) -> list[tuple[int, int, str, str]]:
    """Trả (vị trí dấu {, hết block, header, body), kể cả block lồng nhau."""
    blocks: list[tuple[int, int, str, str]] = []
    n = len(text)
    for i, ch in enumerate(text):
        if ch != "{":
            continue
        line_start = text.rfind("\n", 0, i) + 1
        header = text[line_start : i + 1]
        depth = 1
        j = i + 1
        while j < n and depth:
            if text[j] == "{":
                depth += 1
            elif text[j] == "}":
                depth -= 1
            j += 1
        blocks.append((i, j, header, text[i + 1 : j - 1]))
    return blocks


def patch_text(text: str) -> str:
    if REAL_IP_OLD in text:
        text = text.replace(REAL_IP_OLD, REAL_IP_NEW)
    inserts: list[tuple[int, str]] = []
    for brace, _end, header, body in find_blocks(text):
        head = header.strip()
        if head.startswith("server") and not head.startswith("server_"):
            proxy = any(mark in body for mark in PROXY_MARKS) or "nanoai-shop-locations.inc" in body
            if proxy and STATUS not in body:
                inserts.append((brace + 1, "\n    " + STATUS))
        elif head.startswith("location") and not head.startswith("location @"):
            if any(mark in body for mark in PROXY_MARKS) and GUARD not in body:
                inserts.append((brace + 1, "\n    " + GUARD))
    for pos, snippet in sorted(inserts, key=lambda item: item[0], reverse=True):
        text = text[:pos] + snippet + text[pos:]
    return text


def patch_file(path: Path) -> bool:
    raw = path.read_text(encoding="utf-8")
    if not should_patch(path, raw):
        return False
    updated = patch_text(raw)
    if updated == raw:
        return False
    path.write_text(updated, encoding="utf-8")
    return True


def main(argv: list[str]) -> int:
    changed = 0
    for arg in argv:
        path = Path(arg)
        targets = [path] if path.is_file() else sorted(path.glob("*"))
        for target in targets:
            if not target.is_file():
                continue
            if patch_file(target):
                print(f"patched {target}")
                changed += 1
    print(f"changed {changed}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
