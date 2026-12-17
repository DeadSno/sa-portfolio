#!/usr/bin/env python3
"""Проверки репозитория sa-portfolio (AGENTS.md, раздел 9 + кодировки).

- строгий UTF-8 для текстовых файлов, без BOM и U+FFFD;
- нет mojibake-маркеров (следы перекодирования CP866/CP1251);
- нет пустых .md, блоки кода парные, относительные ссылки живые;
- openapi.yaml парсится (PyYAML, если установлен), JSON-конфиги — валидны.

Выход: 0 — чисто, 1 — есть проблемы (список в stdout).
"""

import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEXT_EXT = {
    ".md",
    ".yaml",
    ".yml",
    ".json",
    ".js",
    ".html",
    ".py",
    ".bpmn",
    ".txt",
    ".sql",
    ".css",
}
SKIP_DIRS = {".git", "node_modules", "__pycache__"}
MOJIBAKE = [
    "\u2568",
    "\u2564",
    "\u0442\u0410\u0424",
]  # следы перекодирования CP866/CP1251
LINK_RE = re.compile(r"\[[^\]]*\]\(([^)]+)\)")


def iter_text_files():
    for dp, dns, fn in os.walk(ROOT):
        dns[:] = [d for d in dns if d not in SKIP_DIRS]
        for f in fn:
            if os.path.splitext(f)[1].lower() in TEXT_EXT:
                yield os.path.join(dp, f)


def check():
    problems = []
    for path in iter_text_files():
        rel = os.path.relpath(path, ROOT)
        raw = open(path, "rb").read()
        if raw.startswith(b"\xef\xbb\xbf"):
            problems.append(("bom", rel))
        try:
            text = raw.decode("utf-8")
        except UnicodeDecodeError:
            problems.append(("not-utf8", rel))
            continue
        # Маркеры внутри inline-кода (`...`) — документированные примеры, не дефект.
        text_for_markers = re.sub(r"`[^`]*`", "", text)
        for marker in MOJIBAKE:
            if marker in text_for_markers:
                problems.append(("mojibake:" + marker, rel))
                break
        if "\ufffd" in text:
            problems.append(("replacement-char", rel))
        if path.endswith(".md"):
            if not text.strip():
                problems.append(("empty", rel))
            if text.count("```") % 2:
                problems.append(("fence", rel))
            for m in LINK_RE.finditer(text):
                tgt = m.group(1).strip()
                if tgt.startswith("<") and tgt.endswith(">"):
                    tgt = tgt[1:-1]
                if tgt.startswith(("http", "mailto", "tel", "#")):
                    continue
                tgt = tgt.split("#")[0]
                if not tgt:
                    continue
                target = os.path.normpath(
                    os.path.join(os.path.dirname(path), tgt.replace("/", os.sep))
                )
                if not os.path.exists(target):
                    problems.append(("link", rel, tgt))
        if path.endswith(".json"):
            try:
                json.loads(text)
            except json.JSONDecodeError as e:
                problems.append(("json", rel, str(e)))
        if os.path.basename(path) == "openapi.yaml":
            try:
                import yaml

                yaml.safe_load(text)
            except ImportError:
                pass  # PyYAML нет локально — CI ставит его в workflow
            except Exception as e:
                problems.append(("yaml", rel, str(e)))
    return problems


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="backslashreplace")
    except Exception:
        pass
    problems = check()
    for p in problems:
        print("PROBLEM:", ascii(p))
    print("problems:", len(problems))
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
