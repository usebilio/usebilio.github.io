#!/usr/bin/env python3
"""
Bilio Architecture & Separation-of-Concerns Linter (Caminho 1 — Zero-Build ES Modules).

Checks:
  1. Allowed folder tree inside src/ (no loose JS files in root or directly in src/)
  2. Strict kebab-case naming for all JS/CSS files and folders
  3. Zero cross-feature imports between src/components/features/<A>/ and <B>/
  4. Zero broken imports, zero missing exports, zero circular imports
  5. Zero duplicate top-level symbols (required for zero-build standalone bundle)
  6. Balanced template literal backticks
"""

import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = os.path.join(ROOT, 'src')

ALLOWED_SRC_PREFIXES = (
    'src/app/',
    'src/components/ui/',
    'src/components/features/',
    'src/services/',
    'src/lib/',
)
KEBAB_RE = re.compile(r'^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)*$')


def main():
    errors = []

    # 1. No loose .js files at repository root
    for fn in os.listdir(ROOT):
        if fn.endswith('.js'):
            errors.append(f'LOOSE ROOT JS FILE: {fn} (move into src/app, src/services, or src/lib)')

    js_files = []
    for dp, dns, fns in os.walk(SRC_DIR):
        for d in dns:
            if not KEBAB_RE.match(d):
                rel_d = os.path.relpath(os.path.join(dp, d), ROOT).replace(os.sep, '/')
                errors.append(f'NON-KEBAB FOLDER: {rel_d}')
        for fn in sorted(fns):
            rel = os.path.relpath(os.path.join(dp, fn), ROOT).replace(os.sep, '/')
            if not KEBAB_RE.match(fn):
                errors.append(f'NON-KEBAB FILE: {rel}')
            if fn.endswith('.js'):
                if not rel.startswith(ALLOWED_SRC_PREFIXES):
                    errors.append(f'DISALLOWED JS LOCATION: {rel} (must be in app/, components/ui/, components/features/, services/, or lib/)')
                if rel.startswith('src/components/features/'):
                    parts = rel.split('/')
                    if len(parts) < 5:
                        errors.append(f'LOOSE FEATURE FILE: {rel} (must live inside src/components/features/<feature>/)')
                js_files.append(os.path.normpath(os.path.join(dp, fn)))

    print(f'Total JS modules: {len(js_files)}')

    export_map = {}
    for p in js_files:
        txt = open(p, 'r', encoding='utf-8').read()
        exps = set(re.findall(r'^\s*export\s+(?:async\s+)?(?:const|let|var|function|class)\s+([A-Za-z0-9_$]+)', txt, re.M))
        export_map[p] = exps

    imp_re = re.compile(r'import\s+\{([^}]+)\}\s+from\s+[\'"]([^\'"]+)[\'"]', re.S)
    graph = {p: [] for p in js_files}

    for p in js_files:
        txt = open(p, 'r', encoding='utf-8').read()
        rel_p = os.path.relpath(p, ROOT).replace(os.sep, '/')
        m_feat = re.match(r'src/components/features/([^/]+)/', rel_p)
        for m in imp_re.finditer(txt):
            syms = [s.strip().split(' as ')[0].strip() for s in m.group(1).split(',') if s.strip()]
            target_rel = m.group(2)
            if not target_rel.startswith('.'):
                continue
            target = os.path.normpath(os.path.join(os.path.dirname(p), target_rel))
            if target not in export_map:
                errors.append(f'MISSING TARGET: {rel_p} -> {target_rel}')
                continue
            graph[p].append(target)
            rel_t = os.path.relpath(target, ROOT).replace(os.sep, '/')
            t_feat = re.match(r'src/components/features/([^/]+)/', rel_t)
            if m_feat and t_feat and m_feat.group(1) != t_feat.group(1):
                errors.append(f'CROSS-FEATURE IMPORT: {rel_p} -> {rel_t}')
            for s in syms:
                if s not in export_map[target]:
                    errors.append(f'MISSING EXPORT: {s} in {rel_t} (imported by {rel_p})')

    # Circular dependency check
    state_map = {}
    def dfs(u):
        state_map[u] = 1
        for v in graph.get(u, []):
            if state_map.get(v) == 1:
                errors.append(f'CIRCULAR IMPORT: {os.path.relpath(u, ROOT)} -> {os.path.relpath(v, ROOT)}')
            elif state_map.get(v, 0) == 0:
                dfs(v)
        state_map[u] = 2

    for p in js_files:
        if state_map.get(p, 0) == 0:
            dfs(p)

    # Duplicate top-level symbol check (for standalone IIFE bundle safety)
    decl_owner = {}
    for p in js_files:
        txt = open(p, 'r', encoding='utf-8').read()
        rel_p = os.path.relpath(p, ROOT).replace(os.sep, '/')
        for name in re.findall(r'^(?:export\s+)?(?:async\s+)?(?:const|let|var|function|class)\s+([A-Za-z0-9_$]+)', txt, re.M):
            if name in decl_owner:
                errors.append(f'DUPLICATE TOP-LEVEL SYMBOL: {name} in {decl_owner[name]} and {rel_p}')
            decl_owner[name] = rel_p

    # Balanced backticks check
    for p in js_files:
        txt = open(p, 'r', encoding='utf-8').read()
        bt = txt.count('`')
        if bt % 2 != 0:
            rel_p = os.path.relpath(p, ROOT).replace(os.sep, '/')
            errors.append(f'ODD BACKTICKS ({bt}) in {rel_p}')

    # Missing ES module import check (catches symbols that work in IIFE bundle but throw ReferenceError on GitHub Pages!)
    all_exported_fns = {}
    all_exported_vars = {}
    for p in js_files:
        txt = open(p, 'r', encoding='utf-8').read()
        rel_p = os.path.relpath(p, ROOT).replace(os.sep, '/')
        for name in re.findall(r'^\s*export\s+(?:async\s+)?function\s+([A-Za-z0-9_$]+)', txt, re.M):
            all_exported_fns[name] = rel_p
        for name in re.findall(r'^\s*export\s+(?:const|let|var)\s+([A-Za-z0-9_$]+)', txt, re.M):
            if len(name) >= 5 and (name.isupper() or '_' in name or any(c.isupper() for c in name[1:])):
                all_exported_vars[name] = rel_p

    for p in js_files:
        txt = open(p, 'r', encoding='utf-8').read()
        rel_p = os.path.relpath(p, ROOT).replace(os.sep, '/')
        no_comments = re.sub(r'//[^\n]*|/\*[\s\S]*?\*/', '', txt)
        imported = set()
        for m in imp_re.finditer(no_comments):
            for s in m.group(1).split(','):
                s = s.strip()
                if not s:
                    continue
                imported.add(s.split(' as ')[-1].strip())
        declared = set(re.findall(r'(?:^|[\s;{(])(?:export\s+)?(?:async\s+)?(?:const|let|var|function|class)\s+([A-Za-z0-9_$]+)', no_comments))
        known = imported | declared
        for sym, owner in all_exported_fns.items():
            if sym in known or len(sym) < 4:
                continue
            if re.search(rf'(?<![.\w$]){re.escape(sym)}\s*\(', no_comments):
                errors.append(f'MISSING ES IMPORT: {sym}() used in {rel_p} without importing from {owner}')
        for sym, owner in all_exported_vars.items():
            if sym in known or owner == rel_p:
                continue
            if re.search(rf'(?<![.\w$"\']){re.escape(sym)}(?![\w$:\'"])', no_comments):
                errors.append(f'MISSING ES VAR IMPORT: {sym} used in {rel_p} without importing from {owner}')

    print('Validation errors:', len(errors))
    for e in errors:
        print('  ERROR:', e)
    sys.exit(1 if errors else 0)


if __name__ == '__main__':
    main()
