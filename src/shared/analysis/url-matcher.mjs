function stripProtocolAndQuery(input) {
  const withoutQuery = String(input || '')
    .trim()
    .replace(/^https?:\/\/[^/]+/i, '')
    .split('?')[0]
    .split('#')[0];

  return withoutQuery;
}

function normalizeDynamicSegments(input) {
  return input
    .replace(/\$\{[^}]*?([A-Za-z_][A-Za-z0-9_]*)\}/g, ':$1')
    .replace(/\$\{[^}]+\}/g, ':param')
    .replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, ':$1');
}

export function normalizeHttpPath(input) {
  const stripped = stripProtocolAndQuery(input || '')
    .replace(/\\/g, '/')
    .replace(/`/g, '')
    .replace(/["']/g, '')
    .replace(/\s+/g, '')
    .replace(/\+/g, '/')
    .replace(/\/+/g, '/');

  const normalized = normalizeDynamicSegments(stripped)
    .replace(/\/+/g, '/')
    .replace(/\/$/, '');

  if (!normalized) {
    return '/';
  }

  return normalized.startsWith('/') ? normalized : `/${normalized}`;
}

export function pathsMatch(leftPath, rightPath) {
  const left = normalizeHttpPath(leftPath)
    .split('/')
    .filter(Boolean)
    .map((segment) => segment.startsWith(':') ? ':param' : segment);
  const right = normalizeHttpPath(rightPath)
    .split('/')
    .filter(Boolean)
    .map((segment) => segment.startsWith(':') ? ':param' : segment);

  if (left.length !== right.length) {
    return false;
  }

  return left.every((segment, index) => {
    const target = right[index];
    return segment === ':param' || target === ':param' || segment === target;
  });
}

export function resolveEndpointMatch(frontendEndpoint, backendEndpoints) {
  const normalizedPath = normalizeHttpPath(frontendEndpoint.path);
  const method = String(frontendEndpoint.method || 'GET').toUpperCase();

  const matched = backendEndpoints.find((candidate) => {
    return String(candidate.method || 'GET').toUpperCase() === method &&
      pathsMatch(normalizedPath, candidate.path);
  });

  if (!matched) {
    return null;
  }

  return {
    method,
    normalizedPath,
    controller: matched.controller,
    sourcePath: matched.path
  };
}
