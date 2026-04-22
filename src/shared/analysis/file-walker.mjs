import fs from 'node:fs/promises';
import path from 'node:path';

const DEFAULT_IGNORED_DIRS = new Set([
  '.git',
  '.idea',
  '.vscode',
  'node_modules',
  'dist',
  'build',
  'target',
  'coverage',
  '.turbo',
  '.next',
  '.nuxt',
  '.gradle',
  '.mvn'
]);

export async function pathExists(targetPath) {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

export async function readTextIfExists(targetPath) {
  try {
    return await fs.readFile(targetPath, 'utf8');
  } catch {
    return null;
  }
}

export async function walkFiles(rootPath, options = {}) {
  const {
    maxDepth = 8,
    include = () => true,
    ignoredDirs = DEFAULT_IGNORED_DIRS
  } = options;

  const results = [];

  async function visit(currentPath, depth) {
    if (depth > maxDepth) {
      return;
    }

    const entries = await fs.readdir(currentPath, { withFileTypes: true });
    for (const entry of entries) {
      const entryPath = path.join(currentPath, entry.name);

      if (entry.isDirectory()) {
        if (ignoredDirs.has(entry.name)) {
          continue;
        }
        await visit(entryPath, depth + 1);
        continue;
      }

      if (entry.isFile() && include(entryPath)) {
        results.push(entryPath);
      }
    }
  }

  await visit(rootPath, 0);
  return results;
}

export async function discoverDirectories(rootPath, options = {}) {
  const { maxDepth = 3, ignoredDirs = DEFAULT_IGNORED_DIRS } = options;
  const results = [rootPath];

  async function visit(currentPath, depth) {
    if (depth >= maxDepth) {
      return;
    }

    const entries = await fs.readdir(currentPath, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) {
        continue;
      }
      if (ignoredDirs.has(entry.name)) {
        continue;
      }

      const entryPath = path.join(currentPath, entry.name);
      results.push(entryPath);
      await visit(entryPath, depth + 1);
    }
  }

  await visit(rootPath, 0);
  return results;
}
