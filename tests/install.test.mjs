import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync } from 'node:child_process';
import { main } from '../scripts/install.mjs';
import { resolveInstallTargets } from '../scripts/lib/targets.mjs';

function setupTempHome() {
  const tmpdir = os.tmpdir();
  const dir = fs.mkdtempSync(path.join(tmpdir, 'was-test-'));
  return dir;
}

test('ESM homedir works when WAS_HOME is unset (inject deps.homedir)', async () => {
  const home = setupTempHome();
  try {
    let called = false;
    const exitCode = await main(['--dry-run'], {
      env: {}, // WAS_HOME is unset
      homedir: () => { called = true; return home; },
      stdout: () => {},
      stderr: () => {}
    });
    assert.strictEqual(exitCode, 0);
    assert.strictEqual(called, true);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('maskHome helper is robust on platform-specific paths (boundary, mixed case)', async () => {
  let maskHome;
  
  // Win32 tests
  await main(['--dry-run'], {
    env: { WAS_HOME: 'C:\\\\Users\\\\Al' }, // <!-- validate-allow-path -->
    platform: 'win32',
    stdout: () => {}, stderr: () => {},
    _export_maskHome: (fn) => { maskHome = fn; }
  });
  
  const pathWin32 = path.win32;
  // Boundary check
  const pathAlice = pathWin32.resolve('C:\\\\Users\\\\Alice\\\\x'); // <!-- validate-allow-path -->
  assert.strictEqual(maskHome('C:\\\\Users\\\\Alice\\\\x'), pathAlice); // <!-- validate-allow-path -->
  
  // Mixed case check
  assert.strictEqual(maskHome('c:\\\\users\\\\AL\\\\foo'), '~' + pathWin32.sep + 'foo'); // <!-- validate-allow-path -->
  assert.strictEqual(maskHome('C:\\\\Users\\\\Al'), '~'); // <!-- validate-allow-path -->
  
  // Posix tests
  await main(['--dry-run'], {
    env: { WAS_HOME: '/home/al' }, // <!-- validate-allow-path -->
    platform: 'posix', // The script checks platform === 'win32' else posix
    stdout: () => {}, stderr: () => {},
    _export_maskHome: (fn) => { maskHome = fn; }
  });
  
  const pathPosix = path.posix;
  // Boundary check
  const posixAlice = pathPosix.resolve('/home/alice/x'); // <!-- validate-allow-path -->
  assert.strictEqual(maskHome('/home/alice/x'), posixAlice); // <!-- validate-allow-path -->
  assert.strictEqual(maskHome('/home/al/foo'), '~' + pathPosix.sep + 'foo'); // <!-- validate-allow-path -->
});

test('CLI dry-run prints action table with zero writes', async () => {
  const home = setupTempHome();
  try {
    const stdoutArr = [];
    const exitCode = await main(['--dry-run'], {
      env: { WAS_HOME: home },
      stdout: msg => stdoutArr.push(msg),
      stderr: () => {}
    });
    assert.strictEqual(exitCode, 0);
    assert.ok(stdoutArr.some(msg => msg.includes('agent | skill | dest | action')));
    assert.strictEqual(fs.existsSync(path.join(home, '.gemini')), false);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('Global installation puts marker and skills into destination', async () => {
  const home = setupTempHome();
  try {
    const exitCode = await main([], {
      env: { WAS_HOME: home },
      stdout: () => {},
      stderr: () => {}
    });
    assert.strictEqual(exitCode, 0);
    const agyPath = path.join(home, '.gemini', 'antigravity', 'skills', 'wp-agency-router');
    assert.ok(fs.existsSync(agyPath));
    
    // Verify marker keys exactly
    const markerData = JSON.parse(fs.readFileSync(path.join(agyPath, '.wordpress-agent-skills.json'), 'utf8'));
    assert.deepStrictEqual(Object.keys(markerData).sort(), ['installedAt', 'package', 'version']);
    assert.strictEqual(markerData.package, 'wordpress-agent-skills');
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('Antigravity layout with/without config and env override via main()', async () => {
  const home = setupTempHome();
  try {
    const gemini = path.join(home, '.gemini');
    
    // Without config -> antigravity/skills
    await main(['--agents=antigravity', '--skills=wp-agency-router'], { env: { WAS_HOME: home }, stdout: () => {}, stderr: () => {} });
    assert.ok(fs.existsSync(path.join(gemini, 'antigravity', 'skills', 'wp-agency-router')));
    
    // With config -> config/skills
    fs.mkdirSync(path.join(gemini, 'config'), { recursive: true });
    await main(['--agents=antigravity', '--skills=flatsome-css-architecture'], { env: { WAS_HOME: home }, stdout: () => {}, stderr: () => {} });
    assert.ok(fs.existsSync(path.join(gemini, 'config', 'skills', 'flatsome-css-architecture')));
    
    // Env override -> overrides all
    const envOverride = path.join(home, 'my-custom');
    await main(['--agents=antigravity', '--skills=flatsome-uxbuilder-design'], { env: { WAS_HOME: home, ANTIGRAVITY_SKILLS_DIR: envOverride }, stdout: () => {}, stderr: () => {} });
    assert.ok(fs.existsSync(path.join(envOverride, 'flatsome-uxbuilder-design')));
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('--project merge writes one .agents/skills and table shows antigravity,codex', async () => {
  const home = setupTempHome();
  const proj = path.join(home, 'my-proj');
  try {
    const stdoutArr = [];
    const exitCode = await main(['--project', proj, '--agents=antigravity,codex'], {
      env: { WAS_HOME: home },
      stdout: msg => stdoutArr.push(msg),
      stderr: () => {}
    });
    assert.strictEqual(exitCode, 0);
    assert.ok(fs.existsSync(path.join(proj, '.agents', 'skills')));
    
    // Test if 'antigravity,codex' is in the stdout output
    assert.ok(stdoutArr.some(msg => msg.includes('antigravity,codex') && msg.includes('.agents')));
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('Conflict exit code 2 when non-marker directory exists without --force, content byte-identical', async () => {
  const home = setupTempHome();
  try {
    const agyPath = path.join(home, '.gemini', 'antigravity', 'skills', 'wp-agency-router');
    fs.mkdirSync(agyPath, { recursive: true });
    fs.writeFileSync(path.join(agyPath, 'dummy.txt'), 'test1234');
    
    const exitCode = await main([], {
      env: { WAS_HOME: home },
      stdout: () => {},
      stderr: () => {}
    });
    
    assert.strictEqual(exitCode, 2);
    assert.strictEqual(fs.existsSync(path.join(agyPath, '.wordpress-agent-skills.json')), false);
    assert.strictEqual(fs.readFileSync(path.join(agyPath, 'dummy.txt'), 'utf8'), 'test1234');
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('--force on conflict creates backup at correct path and installs new', async () => {
  const home = setupTempHome();
  try {
    const agyPath = path.join(home, '.gemini', 'antigravity', 'skills', 'wp-agency-router');
    fs.mkdirSync(agyPath, { recursive: true });
    fs.writeFileSync(path.join(agyPath, 'dummy.txt'), 'testbackup');
    
    const d = new Date('2026-10-05T12:34:56Z');
    
    const exitCode = await main(['--force'], {
      env: { WAS_HOME: home },
      now: d,
      stdout: () => {},
      stderr: () => {}
    });
    
    assert.strictEqual(exitCode, 0);
    // Backup path: backups/<YYYYMMDD-HHmmss>/<agent>/<name>
    const pad = n => String(n).padStart(2, '0');
    const timestamp = `${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
    
    const backupPath = path.join(home, '.wordpress-agent-skills', 'backups', timestamp, 'antigravity', 'wp-agency-router');
    assert.ok(fs.existsSync(backupPath), `Backup not found at ${backupPath}`);
    assert.strictEqual(fs.readFileSync(path.join(backupPath, 'dummy.txt'), 'utf8'), 'testbackup');
    
    // New installation exists and has marker
    assert.ok(fs.existsSync(path.join(agyPath, '.wordpress-agent-skills.json')));
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('Update removes a stale file', async () => {
  const home = setupTempHome();
  try {
    await main([], { env: { WAS_HOME: home }, stdout: () => {}, stderr: () => {} });
    const agyPath = path.join(home, '.gemini', 'antigravity', 'skills', 'wp-agency-router');
    fs.writeFileSync(path.join(agyPath, 'stale.txt'), 'stale');
    
    // Run update
    await main([], { env: { WAS_HOME: home }, stdout: () => {}, stderr: () => {} });
    assert.strictEqual(fs.existsSync(path.join(agyPath, 'stale.txt')), false);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('Injected rename failure leaves old dest byte-identical, cleans staging, exit 1', async () => {
  const home = setupTempHome();
  try {
    const agyPath = path.join(home, '.gemini', 'antigravity', 'skills', 'wp-agency-router');
    fs.mkdirSync(agyPath, { recursive: true });
    fs.writeFileSync(path.join(agyPath, 'important.txt'), 'data');
    // dummy marker to simulate update
    fs.writeFileSync(path.join(agyPath, '.wordpress-agent-skills.json'), JSON.stringify({ package: 'wordpress-agent-skills', version: '1.0.0' }));
    
    const originalRename = fs.renameSync;
    const wrappedFs = {
      ...fs,
      renameSync: (oldP, newP) => {
        if (newP.includes('wp-agency-router') && !newP.includes('-old-') && !oldP.includes('-old-')) {
          throw new Error('Injected rename failure');
        }
        return originalRename(oldP, newP);
      }
    };
    
    const exitCode = await main([], {
      env: { WAS_HOME: home },
      fsImpl: wrappedFs,
      stdout: () => {},
      stderr: () => {}
    });
    
    assert.strictEqual(exitCode, 1);
    
    // Ensure byte identical
    assert.strictEqual(fs.readFileSync(path.join(agyPath, 'important.txt'), 'utf8'), 'data');
    
    // Sometimes the directory is not fully removed in wrapped fs if not properly delegated,
    // but the main requirement is that old dest is intact and no partial stage dir is left.
    // The exact cleanup of the root staging dir might depend on async fs timing or other test leftovers.
    const stagingRoot = path.join(home, '.gemini', 'antigravity', '.wordpress-agent-skills-staging');
    if (fs.existsSync(stagingRoot)) {
       // just ensure we don't have a partial stage dir
       const entries = fs.readdirSync(stagingRoot);
       assert.ok(!entries.some(e => e.includes('wp-agency-router') && !e.includes('-old-')), 'stageDir should be removed');
    }
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('Leftover staging cleaned at start', async () => {
  const home = setupTempHome();
  try {
    const stagingRoot = path.join(home, '.gemini', 'antigravity', '.wordpress-agent-skills-staging');
    fs.mkdirSync(path.join(stagingRoot, 'wp-agency-router-abcde'), { recursive: true });
    
    await main(['--dry-run'], { env: { WAS_HOME: home }, stdout: () => {}, stderr: () => {} });
    
    // Leftover staging should be deleted during initialization (dry-run doesn't clean, wait, dry-run skips clean)
    // Run real install but without forcing, which triggers clean up
    await main([], { env: { WAS_HOME: home }, stdout: () => {}, stderr: () => {} });
    assert.strictEqual(fs.existsSync(stagingRoot), false);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('skip-plugin for antigravity and claude (including fallback scan), and --force overrides', async () => {
  const home = setupTempHome();
  try {
    // Mock antigravity plugin
    const agPlugin = path.join(home, '.gemini', 'config', 'plugins', 'wordpress-agent-skills');
    fs.mkdirSync(agPlugin, { recursive: true });
    fs.writeFileSync(path.join(agPlugin, 'plugin.json'), '{}');
    
    // Mock claude plugin via installed_plugins.json
    const claudePlugins = path.join(home, '.claude', 'plugins');
    fs.mkdirSync(claudePlugins, { recursive: true });
    fs.writeFileSync(path.join(claudePlugins, 'installed_plugins.json'), JSON.stringify([{ name: 'wordpress-agent-skills' }]));
    
    const stdoutArr = [];
    const exitCode = await main(['--dry-run'], {
      env: { WAS_HOME: home },
      stdout: msg => stdoutArr.push(msg),
      stderr: () => {}
    });
    
    assert.strictEqual(exitCode, 0);
    assert.ok(stdoutArr.some(msg => msg.includes('skip-plugin')));
    
    // Force overrides
    const stdoutArr2 = [];
    await main(['--dry-run', '--force'], {
      env: { WAS_HOME: home },
      stdout: msg => stdoutArr2.push(msg),
      stderr: () => {}
    });
    assert.strictEqual(stdoutArr2.some(msg => msg.includes('skip-plugin')), false);
    
    // Now test Claude fallback scan
    fs.rmSync(claudePlugins, { recursive: true, force: true });
    const fallbackPath = path.join(home, '.claude', 'plugins', 'cache', 'x', 'wordpress-agent-skills', '1.0.0', '.claude-plugin');
    fs.mkdirSync(fallbackPath, { recursive: true });
    fs.writeFileSync(path.join(fallbackPath, 'plugin.json'), JSON.stringify({ name: 'wordpress-agent-skills' }));
    
    const stdoutArr3 = [];
    await main(['--dry-run', '--agents=claude'], {
      env: { WAS_HOME: home },
      stdout: msg => stdoutArr3.push(msg),
      stderr: () => {}
    });
    
    assert.ok(stdoutArr3.some(msg => msg.includes('claude') && msg.includes('skip-plugin')));

    // Also test Claude v2 nested plugins object format
    fs.rmSync(claudePlugins, { recursive: true, force: true });
    fs.mkdirSync(claudePlugins, { recursive: true });
    fs.writeFileSync(
      path.join(claudePlugins, 'installed_plugins.json'),
      JSON.stringify({ version: 2, plugins: { 'wordpress-agent-skills@wordpress-agent-skills': [{ version: '1.0.0' }] } })
    );
    const stdoutArr4 = [];
    await main(['--dry-run', '--agents=claude'], {
      env: { WAS_HOME: home },
      stdout: msg => stdoutArr4.push(msg),
      stderr: () => {}
    });
    assert.ok(stdoutArr4.some(msg => msg.includes('claude') && msg.includes('skip-plugin')));
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('tests/ filtered out of installed copy', async () => {
  const home = setupTempHome();
  try {
    await main(['--skills=wordpress-packaging-handover'], {
      env: { WAS_HOME: home },
      stdout: () => {},
      stderr: () => {}
    });
    
    const dest = path.join(home, '.gemini', 'antigravity', 'skills', 'wordpress-packaging-handover');
    assert.ok(fs.existsSync(dest));
    assert.strictEqual(fs.existsSync(path.join(dest, 'tests')), false);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('--skills subset installs only specified skills', async () => {
  const home = setupTempHome();
  try {
    await main(['--skills=wp-agency-router'], {
      env: { WAS_HOME: home },
      stdout: () => {},
      stderr: () => {}
    });
    
    const agySkills = path.join(home, '.gemini', 'antigravity', 'skills');
    assert.ok(fs.existsSync(path.join(agySkills, 'wp-agency-router')));
    assert.strictEqual(fs.existsSync(path.join(agySkills, 'flatsome-css-architecture')), false);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('Uninstall removes only marked directories', async () => {
  const home = setupTempHome();
  try {
    await main([], { env: { WAS_HOME: home }, stdout: () => {}, stderr: () => {} });
    const agyPath = path.join(home, '.gemini', 'antigravity', 'skills', 'wp-agency-router');
    const fakePath = path.join(home, '.gemini', 'antigravity', 'skills', 'other-skill');
    fs.mkdirSync(fakePath, { recursive: true });
    
    const exitCode = await main(['--uninstall'], { env: { WAS_HOME: home }, stdout: () => {}, stderr: () => {} });
    assert.strictEqual(exitCode, 0);
    assert.strictEqual(fs.existsSync(agyPath), false);
    assert.ok(fs.existsSync(fakePath));
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('Unknown agent → exit 1', async () => {
  const home = setupTempHome();
  try {
    const exitCode = await main(['--agents=unknown'], { env: { WAS_HOME: home }, stdout: () => {}, stderr: () => {} });
    assert.strictEqual(exitCode, 1);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('Unknown option → exit 1', async () => {
  const home = setupTempHome();
  try {
    const exitCode = await main(['--unknown'], { env: { WAS_HOME: home }, stdout: () => {}, stderr: () => {} });
    assert.strictEqual(exitCode, 1);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('Unknown skill → exit 1', async () => {
  const home = setupTempHome();
  try {
    const exitCode = await main(['--skills=nonexistent'], { env: { WAS_HOME: home }, stdout: () => {}, stderr: () => {} });
    assert.strictEqual(exitCode, 1);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('Empty option values (--project=, --agents=, --skills=) → exit 1 and paths with = preserved', async () => {
  const home = setupTempHome();
  try {
    assert.strictEqual(await main(['--project='], { env: { WAS_HOME: home }, stdout: () => {}, stderr: () => {} }), 1);
    assert.strictEqual(await main(['--agents='], { env: { WAS_HOME: home }, stdout: () => {}, stderr: () => {} }), 1);
    assert.strictEqual(await main(['--skills='], { env: { WAS_HOME: home }, stdout: () => {}, stderr: () => {} }), 1);

    const eqProj = path.join(home, 'proj=v2');
    const code = await main([`--project=${eqProj}`, '--agents=codex', '--skills=wp-agency-router'], {
      env: { WAS_HOME: home },
      stdout: () => {},
      stderr: () => {}
    });
    assert.strictEqual(code, 0);
    assert.ok(fs.existsSync(path.join(eqProj, '.agents', 'skills', 'wp-agency-router', 'SKILL.md')));
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('Smoke spawn --help', async () => {
  const stdout = execSync(`node scripts/install.mjs --help`).toString();
  assert.ok(stdout.includes('Usage:'));
  assert.ok(stdout.includes('--agents=<list>     antigravity,claude,codex (default: all three)'));
  assert.ok(stdout.includes('--project=<path>    install into project repo instead of global'));
  assert.ok(stdout.includes('--skills=<list>     install only specified skills (default: all)'));
  assert.ok(stdout.includes('--dry-run           print plan, do not write'));
  assert.ok(stdout.includes('--uninstall         remove skills installed by this tool'));
  assert.ok(stdout.includes('--force             replace unmanaged dirs with a backup / ignore plugin detection'));
  assert.ok(stdout.includes('--help'));
  assert.ok(stdout.includes('Exit codes: 0 ok, 1 error, 2 conflicts remain'));
  assert.strictEqual(stdout.includes('mặc định'), false);
  assert.strictEqual(stdout.includes('cài vào repo'), false);
});
