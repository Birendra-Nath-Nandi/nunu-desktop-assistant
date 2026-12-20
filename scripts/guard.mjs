import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const RULES = [
  { name: 'nodeIntegration enabled', pattern: /nodeIntegration\s*:\s*true/ },
  { name: 'contextIsolation disabled', pattern: /contextIsolation\s*:\s*false/ },
  { name: 'webSecurity disabled', pattern: /webSecurity\s*:\s*false/ },
  { name: 'sandbox disabled', pattern: /sandbox\s*:\s*false/ },
  { name: 'shell: true is forbidden', pattern: /\bshell\s*:\s*true/ },
  { name: 'execSync is forbidden', pattern: /\bexecSync\s*\(/ },
  { name: 'direct child_process exec is forbidden', pattern: /(?<!\.)\bexec\s*\(/ },
  { name: 'eval is forbidden', pattern: /\beval\s*\(/ },
  { name: 'new Function is forbidden', pattern: /\bnew\s+Function\s*\(/ },
  { name: 'dangerouslySetInnerHTML is forbidden', pattern: /dangerouslySetInnerHTML/ },
  { name: 'innerHTML assignment is forbidden', pattern: /\.innerHTML\s*=/ },
  { name: 'hardcoded API-key-looking literal', pattern: /\bsk-[A-Za-z0-9_-]{16,}/ }
]

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) walk(full, out)
    else out.push(full)
  }
  return out
}

const violations = []
const files = walk('src')

for (const file of files) {
  const rel = relative('.', file).split(sep).join('/')
  const text = readFileSync(file, 'utf8')
  const lines = text.split(/\r?\n/)
  lines.forEach((line, index) => {
    for (const rule of RULES) {
      if (rule.pattern.test(line)) {
        violations.push(`${rel}:${index + 1}  ${rule.name}`)
      }
    }
    if (rel.startsWith('src/renderer/') && /from\s+['"]electron['"]/.test(line)) {
      violations.push(`${rel}:${index + 1}  renderer must not import electron directly`)
    }
    if ((rel.startsWith('src/renderer/') || rel.startsWith('src/preload/')) && /from\s+['"]@main\//.test(line)) {
      violations.push(`${rel}:${index + 1}  ${rel.startsWith('src/preload/') ? 'preload' : 'renderer'} must not import @main modules`)
    }
  })
}

if (violations.length > 0) {
  console.error('GUARD FAILED — forbidden patterns found:')
  for (const violation of violations) console.error(`  - ${violation}`)
  process.exit(1)
}

console.log(`GUARD OK — scanned ${files.length} files in src/`)
