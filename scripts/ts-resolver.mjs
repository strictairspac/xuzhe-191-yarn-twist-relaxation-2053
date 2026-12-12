import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export async function resolve(specifier, context, nextResolve) {
  if ((specifier.startsWith('./') || specifier.startsWith('../')) && !/\.[a-zA-Z0-9]+$/.test(specifier)) {
    const base = new URL(specifier, context.parentURL)
    for (const candidate of [base.href + '.ts', base.href + '/index.ts']) {
      if (existsSync(fileURLToPath(candidate))) {
        return nextResolve(candidate, context)
      }
    }
  }
  return nextResolve(specifier, context)
}

export async function load(url, context, nextLoad) {
  if (url.endsWith('.json')) {
    const source = readFileSync(fileURLToPath(url), 'utf8')
    return { format: 'json', source, shortCircuit: true }
  }
  return nextLoad(url, context)
}
