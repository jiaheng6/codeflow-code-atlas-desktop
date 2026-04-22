import { normalizeHttpPath } from './url-matcher.mjs';

export function detectSecurityIssues(files) {
  const issues = [];

  for (const file of files) {
    const content = file.content || '';
    const lines = content.split(/\r?\n/);

    lines.forEach((line, index) => {
      if (/(password|secret|token|api[_-]?key)\s*[:=]\s*['"][^'"]{4,}/i.test(line)) {
        issues.push({
          severity: 'high',
          title: 'Hardcoded secret',
          path: file.relativePath,
          line: index + 1,
          description: 'Potential hardcoded secret detected.',
          code: line.trim()
        });
      }
    });

    if (/\beval\s*\(/.test(content)) {
      issues.push({
        severity: 'medium',
        title: 'Dynamic code execution',
        path: file.relativePath,
        description: 'Avoid eval() in desktop applications.',
        code: 'eval(...)'
      });
    }

    if (/innerHTML\s*=/.test(content)) {
      issues.push({
        severity: 'medium',
        title: 'Unsafe HTML injection',
        path: file.relativePath,
        description: 'innerHTML assignments should be sanitized.',
        code: 'innerHTML = ...'
      });
    }
  }

  return issues;
}

export function detectPatterns(analysis) {
  const patterns = [];

  if (analysis.spring.controllers.length && analysis.spring.services.length && analysis.spring.repositories.length) {
    patterns.push({
      name: 'Spring Layered Architecture',
      severity: 'info',
      icon: '🏗️',
      description: 'Detected the standard controller → service → repository layering.',
      files: [
        ...analysis.spring.controllers.map((item) => ({ path: item.relativePath, name: item.className })),
        ...analysis.spring.services.map((item) => ({ path: item.relativePath, name: item.className })),
        ...analysis.spring.repositories.map((item) => ({ path: item.relativePath, name: item.className }))
      ]
    });
  }

  if (analysis.vue.routes.length) {
    patterns.push({
      name: 'Vue Route-driven Views',
      severity: 'info',
      icon: '🧭',
      description: 'Detected a router-based Vue application structure.',
      files: analysis.vue.routes.map((route) => ({
        path: route.componentPath,
        name: route.name || normalizeHttpPath(route.path)
      }))
    });
  }

  return patterns;
}

export function buildIssues({ files, spring, vue, chains }) {
  const issues = [];

  const largeFiles = files.filter((file) => file.lineCount > 500);
  if (largeFiles.length) {
    issues.push({
      type: 'warning',
      title: `${largeFiles.length} Large Files`,
      description: 'Files over 500 lines are harder to maintain.',
      items: largeFiles.map((file) => ({
        name: file.relativePath,
        file: file.relativePath,
        lines: file.lineCount
      }))
    });
  }

  if (!spring.controllers.length) {
    issues.push({
      type: 'critical',
      title: 'No Spring controllers detected',
      description: 'The backend module did not produce any controller endpoints.',
      items: []
    });
  }

  if (!vue.routes.length) {
    issues.push({
      type: 'critical',
      title: 'No Vue routes detected',
      description: 'The frontend module did not produce any route definitions.',
      items: []
    });
  }

  const unmatched = chains.filter((chain) => chain.status !== 'resolved');
  if (unmatched.length) {
    issues.push({
      type: 'warning',
      title: `${unmatched.length} Unresolved Frontend Endpoints`,
      description: 'Some frontend API calls could not be matched to Spring endpoints.',
      items: unmatched.map((chain) => ({
        name: chain.routeOrView,
        file: chain.componentPath,
        endpoint: `${chain.apiMethod} ${chain.apiPath}`,
        status: chain.status
      }))
    });
  }

  return issues;
}

export function buildSuggestions({ chains, securityIssues }) {
  const suggestions = [];

  const unmatched = chains.filter((chain) => chain.status === 'unmatched');
  if (unmatched.length) {
    suggestions.push({
      priority: 'high',
      title: 'Resolve frontend/backend API mismatches',
      action: 'Review unresolved endpoint calls and align controller mappings.',
      impact: `${unmatched.length} unmatched routes currently break end-to-end traceability.`
    });
  }

  if (securityIssues.length) {
    suggestions.push({
      priority: 'critical',
      title: 'Address security findings',
      action: 'Fix high-risk secrets and unsafe HTML or eval usage.',
      impact: `${securityIssues.length} security issues detected in the imported project.`
    });
  }

  return suggestions;
}
