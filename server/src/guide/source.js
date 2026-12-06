import { readdir, readFile, stat } from 'node:fs/promises';
import { extname, join, relative, resolve, sep } from 'node:path';

// The game guide (the owner, 2026-12-06): what the guide can read. A fixed list of the repository's parts, walked
// once and kept in memory; nothing outside it, no dotfile (.env), no binary and nothing large. Every tool here reads:
// the guide has no way to write, run or fetch anything.
export const GUIDE_ENTRIES = Object.freeze([
  'README.md', 'STATUS.md', 'parallang.md', 'prototype.md', 'render.yaml',
  'client/src', 'aesthetic/src', 'server/src', 'content', 'prompts', 'docs', 'parallang_obsidian',
]);
const TEXT = new Set(['.js', '.jsx', '.mjs', '.cjs', '.ts', '.json', '.md', '.yaml', '.yml', '.css', '.html', '.txt']);
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', '__tests__', 'test', 'playtests', 'playtest', 'trail']);
const MAX_FILE_BYTES = 400_000;
export const READ_LINES = 400;
const READ_CHARS = 60_000;
const SEARCH_HITS = 80;
const LIST_ENTRIES = 300;

const posix = (path) => path.split(sep).join('/');

export class GuideSource {
  constructor({ root, entries = GUIDE_ENTRIES } = {}) {
    if (!root) throw new Error('The guide needs the repository root.');
    this.root = resolve(root);
    this.entries = entries;
    this.files = null; // path → text, read once
  }

  async load() {
    this.loading ??= this.#walkAll().then((files) => { this.files = files; return files; });
    return this.loading;
  }

  async #walkAll() {
    const files = new Map();
    for (const entry of this.entries) await this.#walk(resolve(this.root, entry), files);
    return files;
  }

  async #walk(path, files) {
    let info;
    try { info = await stat(path); } catch { return; }
    const name = path.slice(path.lastIndexOf(sep) + 1);
    if (name.startsWith('.')) return;
    if (info.isDirectory()) {
      if (SKIP_DIRS.has(name)) return;
      const names = (await readdir(path)).sort();
      for (const child of names) await this.#walk(join(path, child), files);
      return;
    }
    if (!info.isFile() || info.size > MAX_FILE_BYTES || !TEXT.has(extname(name).toLowerCase())) return;
    const rel = posix(relative(this.root, path));
    if (rel.startsWith('..')) return;
    files.set(rel, await readFile(path, 'utf8'));
  }

  // A path the model gives, made the key it is kept under; null for anything outside the list.
  #key(path) {
    const clean = posix(String(path ?? '').trim()).replace(/^\.?\/+/, '').replace(/\/+$/, '');
    if (clean.split('/').some((part) => part === '..')) return null;
    return clean;
  }

  async list(path = '') {
    const files = await this.load();
    const base = this.#key(path);
    if (base === null) return 'That path is outside what the guide can read.';
    const prefix = base ? `${base}/` : '';
    const seen = new Map();
    for (const file of files.keys()) {
      if (!file.startsWith(prefix)) continue;
      const rest = file.slice(prefix.length);
      const cut = rest.indexOf('/');
      const child = cut < 0 ? rest : `${rest.slice(0, cut)}/`;
      seen.set(child, (seen.get(child) ?? 0) + 1);
    }
    if (!seen.size) return files.has(base) ? `${base} is a file; read it with read_file.` : `Nothing at "${base}".`;
    const rows = [...seen].map(([child, count]) => (child.endsWith('/') ? `${child} (${count} files)` : child));
    return `${prefix || '(root)'}\n${rows.slice(0, LIST_ENTRIES).join('\n')}${rows.length > LIST_ENTRIES ? `\n… ${rows.length - LIST_ENTRIES} more` : ''}`;
  }

  async find(pattern) {
    const files = await this.load();
    const words = String(pattern ?? '').toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return 'Give a part of a file name to look for.';
    const hits = [...files.keys()].filter((file) => words.every((word) => file.toLowerCase().includes(word)));
    if (!hits.length) return `No file name holds "${pattern}".`;
    return `${hits.slice(0, LIST_ENTRIES).join('\n')}${hits.length > LIST_ENTRIES ? `\n… ${hits.length - LIST_ENTRIES} more` : ''}`;
  }

  async search(query, { path = '', regex = false } = {}) {
    const files = await this.load();
    const text = String(query ?? '');
    if (!text.trim()) return 'Give something to search for.';
    let test;
    if (regex) {
      let pattern;
      try { pattern = new RegExp(text, 'i'); } catch (error) { return `That is not a valid regular expression: ${error.message}`; }
      test = (line) => pattern.test(line);
    } else {
      const lower = text.toLowerCase();
      test = (line) => line.toLowerCase().includes(lower);
    }
    const base = this.#key(path);
    if (base === null) return 'That path is outside what the guide can read.';
    const hits = [];
    let total = 0;
    for (const [file, body] of files) {
      if (base && file !== base && !file.startsWith(`${base}/`)) continue;
      const lines = body.split('\n');
      for (let index = 0; index < lines.length; index += 1) {
        if (!test(lines[index])) continue;
        total += 1;
        if (hits.length < SEARCH_HITS) hits.push(`${file}:${index + 1}: ${lines[index].trim().slice(0, 240)}`);
      }
    }
    if (!total) return `No line holds "${text}"${base ? ` under ${base}` : ''}.`;
    return `${hits.join('\n')}${total > hits.length ? `\n… ${total - hits.length} more lines; narrow the search with a path.` : ''}`;
  }

  async read(path, { offset = 1, limit = READ_LINES } = {}) {
    const files = await this.load();
    const key = this.#key(path);
    if (key === null) return 'That path is outside what the guide can read.';
    const body = files.get(key);
    if (body === undefined) return `There is no readable file "${key}". Use find_files or list_directory to find its name.`;
    const lines = body.split('\n');
    const start = Math.max(1, Math.floor(Number(offset) || 1));
    const count = Math.min(READ_LINES, Math.max(1, Math.floor(Number(limit) || READ_LINES)));
    const shown = [];
    let chars = 0;
    let index = start - 1;
    for (; index < Math.min(lines.length, start - 1 + count); index += 1) {
      const row = `${index + 1}\t${lines[index]}`;
      if (chars + row.length > READ_CHARS) break;
      shown.push(row);
      chars += row.length + 1;
    }
    const rest = lines.length - index;
    return `${key} (${lines.length} lines)\n${shown.join('\n')}${rest > 0 ? `\n… ${rest} more lines; read on with offset ${index + 1}.` : ''}`;
  }
}
