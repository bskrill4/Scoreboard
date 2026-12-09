// Commits a ledger file to the `ledger` branch (since Dec 8): fetches the branch,
// merges the file into the branch's copy entry by entry (js/ledger.js's rule, so a
// push never drops what someone else pushed), commits if anything changed and pushes,
// once more from a fresh fetch if the push was refused. Run by run.mjs --push-cmd
// during a watch and by the workflow's last step:
//
//   LEDGER_FILE=path/to/ledger.json node push.mjs    (or: node push.mjs path/to/ledger.json)
//
// Uses a worktree of the branch in LEDGER_WORKTREE (default: the system's temp folder).
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { ROOT, mergeAll, format, readLedger } from './ledgerfile.mjs';

const FILE = path.resolve(process.argv[2] || process.env.LEDGER_FILE || path.join(ROOT, 'data', 'ledger.json'));
const DIR = path.resolve(process.env.LEDGER_WORKTREE || path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'ledger-branch'));
const git = (args, cwd = ROOT) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const tryGit = (args, cwd) => {
  try {
    return git(args, cwd);
  } catch (e) {
    return null;
  }
};

function checkout() {
  const remote = tryGit(['fetch', '-q', '--depth=1', 'origin', '+ledger:refs/remotes/origin/ledger']) != null && tryGit(['rev-parse', '-q', '--verify', 'refs/remotes/origin/ledger']);
  if (!existsSync(path.join(DIR, '.git'))) {
    tryGit(['worktree', 'prune']);
    if (remote) git(['worktree', 'add', '-q', '-B', 'ledger', DIR, 'origin/ledger']);
    else git(['worktree', 'add', '-q', '--orphan', '-b', 'ledger', DIR]);
  } else if (remote) git(['reset', '-q', '--hard', 'origin/ledger'], DIR);
}

async function attempt() {
  checkout();
  const branch = await readLedger(path.join(DIR, 'ledger.json'));
  const merged = mergeAll(await readLedger(FILE), branch);
  await writeFile(path.join(DIR, 'ledger.json'), format(merged));
  git(['add', 'ledger.json'], DIR);
  if (tryGit(['diff', '--cached', '--quiet'], DIR) != null) return 'no change';
  git(['commit', '-q', '-m', `Ledger ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`], DIR);
  git(['push', '-q', 'origin', 'HEAD:refs/heads/ledger'], DIR);
  return `committed ${git(['rev-parse', '--short', 'HEAD'], DIR)}`;
}

try {
  console.log(await attempt());
} catch (e) {
  // Refused (someone pushed in between): start over from their copy.
  try {
    console.log(await attempt());
  } catch (e2) {
    console.error(String(e2.stderr || e2.message || e2));
    process.exit(1);
  }
}
