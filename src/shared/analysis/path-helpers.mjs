import path from 'node:path';

export function toPosixPath(value) {
  return value.replace(/\\/g, '/');
}

export function relativeTo(rootPath, targetPath) {
  const relativePath = path.relative(rootPath, targetPath);
  return toPosixPath(relativePath);
}

export function joinHttpPaths(basePath = '', childPath = '') {
  const combined = [basePath, childPath]
    .filter(Boolean)
    .join('/')
    .replace(/\/+/g, '/');

  if (!combined) {
    return '/';
  }

  return combined.startsWith('/') ? combined : `/${combined}`;
}

export function safeProjectName(rootPath) {
  const normalized = path.basename(rootPath);
  return normalized || 'project';
}
