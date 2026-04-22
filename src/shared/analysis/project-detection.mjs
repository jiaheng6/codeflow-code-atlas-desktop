import fs from 'node:fs/promises';
import path from 'node:path';

import { discoverDirectories, pathExists, readTextIfExists, walkFiles } from './file-walker.mjs';
import { safeProjectName } from './path-helpers.mjs';

async function detectSpringModule(directoryPath) {
  const hasPom = await pathExists(path.join(directoryPath, 'pom.xml'));
  const hasGradle = await pathExists(path.join(directoryPath, 'build.gradle')) ||
    await pathExists(path.join(directoryPath, 'build.gradle.kts'));
  const hasJavaSources = await pathExists(path.join(directoryPath, 'src', 'main', 'java'));

  if (!hasPom && !hasGradle && !hasJavaSources) {
    return null;
  }

  const javaFiles = hasJavaSources
    ? await walkFiles(path.join(directoryPath, 'src', 'main', 'java'), {
      maxDepth: 8,
      include: (filePath) => filePath.endsWith('.java')
    })
    : [];

  const sampleContent = await Promise.all(javaFiles.slice(0, 5).map((filePath) => readTextIfExists(filePath)));
  const looksLikeSpring = sampleContent.some((content) => {
    return content && /@SpringBootApplication|@RestController|@Controller|@Service|@Repository/i.test(content);
  });

  if (!hasPom && !hasGradle && !looksLikeSpring) {
    return null;
  }

  return {
    framework: 'springboot',
    kind: 'backend',
    rootPath: directoryPath,
    displayName: path.basename(directoryPath),
    entryHints: ['src/main/java', 'src/main/resources']
  };
}

async function detectVueModule(directoryPath) {
  const packageJsonPath = path.join(directoryPath, 'package.json');
  const packageJson = await readTextIfExists(packageJsonPath);
  const hasRouterDir = await pathExists(path.join(directoryPath, 'src', 'router'));
  const viteConfigExists = await pathExists(path.join(directoryPath, 'vite.config.js')) ||
    await pathExists(path.join(directoryPath, 'vite.config.ts')) ||
    await pathExists(path.join(directoryPath, 'vue.config.js'));

  let dependencies = {};
  if (packageJson) {
    try {
      const parsed = JSON.parse(packageJson);
      dependencies = {
        ...(parsed.dependencies || {}),
        ...(parsed.devDependencies || {})
      };
    } catch {
      dependencies = {};
    }
  }

  const hasVueDependency = Boolean(dependencies.vue);
  let hasVueFiles = false;
  if (await pathExists(path.join(directoryPath, 'src'))) {
    const vueFiles = await walkFiles(path.join(directoryPath, 'src'), {
      maxDepth: 6,
      include: (filePath) => filePath.endsWith('.vue')
    });
    hasVueFiles = vueFiles.length > 0;
  }

  if (!hasVueDependency && !hasRouterDir && !viteConfigExists && !hasVueFiles) {
    return null;
  }

  return {
    framework: 'vue',
    kind: 'frontend',
    rootPath: directoryPath,
    displayName: path.basename(directoryPath),
    entryHints: ['src/router', 'src/views', 'src/components']
  };
}

function dedupeModules(modules) {
  const byKey = new Map();
  for (const module of modules) {
    const key = `${module.framework}:${module.rootPath}`;
    if (!byKey.has(key)) {
      byKey.set(key, module);
    }
  }
  return Array.from(byKey.values());
}

export async function detectProjectStructure(rootPath) {
  const directories = await discoverDirectories(rootPath, { maxDepth: 3 });
  const modules = [];

  for (const directoryPath of directories) {
    const springModule = await detectSpringModule(directoryPath);
    if (springModule) {
      modules.push(springModule);
    }

    const vueModule = await detectVueModule(directoryPath);
    if (vueModule) {
      modules.push(vueModule);
    }
  }

  const uniqueModules = dedupeModules(modules);
  const detectedStacks = [...new Set(uniqueModules.map((module) => module.framework))];

  return {
    name: safeProjectName(rootPath),
    rootPath,
    detectedStacks,
    modules: uniqueModules
  };
}
