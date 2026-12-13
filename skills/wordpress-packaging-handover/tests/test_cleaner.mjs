/**
 * Test Suite: Smart Project Cleaner (cleaner.mjs)
 * Module: scripts\cleaner.mjs
 */

import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { cleanProject } from '../scripts/cleaner.mjs';
import { detectActiveWordPress } from '../scripts/lib/wp-detect.mjs';

console.log('=== RUNNING SMART CLEANER TEST SUITE ===\n');

let passCount = 0;
let failCount = 0;

async function runAsyncTest(testName, fn) {
  try {
    await fn();
    console.log(`[PASS] ${testName}`);
    passCount++;
  } catch (err) {
    console.error(`[FAIL] ${testName}`);
    console.error(`       Error: ${err.message}`);
    if (err.stack) {
      console.error(`       Stack: ${err.stack.split('\n').slice(1, 4).join('\n')}`);
    }
    failCount++;
  }
}

/**
 * Helper to build a fresh fixture directory structure
 */
function createFixture(fixtureName) {
  const tempDir = path.join(os.tmpdir(), `wp-cleaner-fixture-${fixtureName}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  fs.mkdirSync(tempDir, { recursive: true });

  const writeDummy = (relPath, content = 'dummy content') => {
    const fullPath = path.join(tempDir, relPath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content, 'utf8');
  };

  // 1. Root dummy junk and design files
  writeDummy('file.bak', 'backup data 12345');
  writeDummy('test.tmp', 'temp data 67890');
  writeDummy('design.fig', 'mock figma binary content');
  writeDummy('design.psd', 'mock photoshop binary content');
  writeDummy('sub/folder/nested.bak.old', 'nested backup');
  writeDummy('sub/folder/editor.swp', 'swap file');

  // 2. wc-logs directory
  writeDummy('wp-content/uploads/wc-logs/error.log', 'fatal error log line 1\nline 2');
  writeDummy('wp-content/uploads/wc-logs/sub/fatal.log', 'nested log file');

  // 3. scratch directory
  writeDummy('scratch/temp.txt', 'scratchpad notes');
  writeDummy('scratch/nested/cache.json', '{"cached": true}');

  // Agent / IDE metadata directories
  writeDummy('.idea/workspace.xml', '<project></project>');
  writeDummy('.gemini/config.json', '{}');
  writeDummy('.claude/history.json', '[]');
  writeDummy('.claude/history.bak', 'old history'); // this must remain because .claude is ignored
  writeDummy('.codex/state', '1');
  writeDummy('.agents/metadata', 'info');
  writeDummy('.cursor/rules', 'rule');

  // 4. Default themes & active theme
  writeDummy('wp-content/themes/twentytwentyone/style.css', '/* Theme Name: Twenty Twenty-One */');
  writeDummy('wp-content/themes/twentytwentytwo/style.css', '/* Theme Name: Twenty Twenty-Two */');
  writeDummy('wp-content/themes/twentytwentytwo/index.php', '<?php // silence');
  writeDummy('wp-content/themes/active-theme/style.css', '/* Theme Name: Active Theme */ body { color: red; }');
  writeDummy('wp-content/themes/active-theme/functions.php', '<?php // active theme functions');

  // 5. Plugins
  writeDummy('wp-content/plugins/akismet/akismet.php', '<?php /* Plugin Name: Akismet Anti-spam */');
  writeDummy('wp-content/plugins/akismet/readme.txt', 'Akismet readme');
  writeDummy('wp-content/plugins/hello.php', '<?php /* Plugin Name: Hello Dolly */');
  writeDummy('wp-content/plugins/my-active-plugin/plugin.php', '<?php /* Plugin Name: My Active Plugin */');
  writeDummy('wp-content/plugins/my-inactive-plugin/plugin.php', '<?php /* Plugin Name: Inactive Plugin */');

  // 6. Regular project file that must remain untouched
  writeDummy('index.php', '<?php // WordPress core root');
  writeDummy('wp-config-sample.php', '<?php // sample config');

  return tempDir;
}

// -----------------------------------------------------------------------------
// Test 1: Full Clean according to Brief requirements
// -----------------------------------------------------------------------------
await runAsyncTest('Test 1: Full Clean removes junk, design files, logs, scratch, twenty* themes, and inactive hello.php while preserving whitelisted active plugins and theme', async () => {
  const fixtureDir = createFixture('full-clean');

  try {
    const options = {
      activePlugins: ['akismet/akismet.php', 'my-active-plugin/plugin.php'],
      activeTheme: 'active-theme'
    };

    const result = await cleanProject(fixtureDir, options);

    // Verify return structure
    assert(result, 'Result must be an object');
    assert(Array.isArray(result.cleanedFiles), 'cleanedFiles must be an array');
    assert(Array.isArray(result.skippedWhitelisted), 'skippedWhitelisted must be an array');
    assert(typeof result.spaceFreedBytes === 'number', 'spaceFreedBytes must be a number');
    assert(result.spaceFreedBytes > 0, 'spaceFreedBytes must be greater than 0');

    // Verify deleted items on disk
    assert(!fs.existsSync(path.join(fixtureDir, 'file.bak')), 'file.bak must be deleted');
    assert(!fs.existsSync(path.join(fixtureDir, 'test.tmp')), 'test.tmp must be deleted');
    assert(!fs.existsSync(path.join(fixtureDir, 'design.fig')), 'design.fig must be deleted');
    assert(!fs.existsSync(path.join(fixtureDir, 'design.psd')), 'design.psd must be deleted');
    assert(!fs.existsSync(path.join(fixtureDir, 'sub/folder/nested.bak.old')), 'nested.bak.old must be deleted');
    assert(!fs.existsSync(path.join(fixtureDir, 'sub/folder/editor.swp')), 'editor.swp must be deleted');
    assert(!fs.existsSync(path.join(fixtureDir, 'wp-content/uploads/wc-logs')), 'wc-logs dir must be deleted');
    assert(!fs.existsSync(path.join(fixtureDir, 'scratch')), 'scratch dir must be deleted');
    assert(!fs.existsSync(path.join(fixtureDir, 'wp-content/themes/twentytwentyone')), 'twentytwentyone must be deleted');
    assert(!fs.existsSync(path.join(fixtureDir, 'wp-content/themes/twentytwentytwo')), 'twentytwentytwo must be deleted');
    assert(!fs.existsSync(path.join(fixtureDir, 'wp-content/plugins/hello.php')), 'hello.php must be deleted if inactive');

    // Verify whitelisted items preserved on disk
    assert(fs.existsSync(path.join(fixtureDir, 'wp-content/plugins/akismet/akismet.php')), 'active plugin akismet must NOT be deleted');
    assert(fs.existsSync(path.join(fixtureDir, 'wp-content/plugins/my-active-plugin/plugin.php')), 'active plugin my-active-plugin must NOT be deleted');
    assert(fs.existsSync(path.join(fixtureDir, 'wp-content/themes/active-theme/style.css')), 'active-theme must NOT be deleted');
    assert(fs.existsSync(path.join(fixtureDir, 'index.php')), 'core index.php must NOT be deleted');
    assert(fs.existsSync(path.join(fixtureDir, 'wp-config-sample.php')), 'wp-config-sample.php must NOT be deleted');

    for (const dir of ['.idea', '.gemini', '.claude', '.codex', '.agents', '.cursor']) {
      assert(fs.existsSync(path.join(fixtureDir, dir)), `${dir} must be ignored by cleaner and remain on disk`);
    }
    assert(fs.existsSync(path.join(fixtureDir, '.claude', 'history.bak')), '.claude/history.bak must remain on disk because .claude is ignored');

    // Verify skippedWhitelisted contains active plugins and active theme
    const whitelistedNames = result.skippedWhitelisted.join(' ');
    assert(whitelistedNames.includes('akismet'), 'skippedWhitelisted must mention akismet');
    assert(whitelistedNames.includes('my-active-plugin'), 'skippedWhitelisted must mention my-active-plugin');
    assert(whitelistedNames.includes('active-theme'), 'skippedWhitelisted must mention active-theme');

    // Verify cleanedFiles contains cleaned elements
    const cleanedNames = result.cleanedFiles.join(' ');
    assert(cleanedNames.includes('file.bak'), 'cleanedFiles must include file.bak');
    assert(cleanedNames.includes('design.fig'), 'cleanedFiles must include design.fig');
    assert(cleanedNames.includes('wc-logs'), 'cleanedFiles must include wc-logs');
    assert(cleanedNames.includes('scratch'), 'cleanedFiles must include scratch');
    assert(cleanedNames.includes('twentytwentyone'), 'cleanedFiles must include twentytwentyone');
    assert(cleanedNames.includes('hello.php'), 'cleanedFiles must include hello.php');
  } finally {
    fs.rmSync(fixtureDir, { recursive: true, force: true });
  }
});

// -----------------------------------------------------------------------------
// Test 2: Dry Run Mode (dryRun: true)
// -----------------------------------------------------------------------------
await runAsyncTest('Test 2: Dry Run mode calculates cleanedFiles and spaceFreedBytes without deleting anything from disk', async () => {
  const fixtureDir = createFixture('dry-run');

  try {
    const options = {
      dryRun: true,
      activePlugins: ['akismet/akismet.php', 'my-active-plugin/plugin.php'],
      activeTheme: 'active-theme'
    };

    const result = await cleanProject(fixtureDir, options);

    assert(result.spaceFreedBytes > 0, 'Dry run spaceFreedBytes must be > 0');
    assert(result.cleanedFiles.length > 0, 'Dry run cleanedFiles must not be empty');

    // In dry run, files MUST STILL EXIST on disk!
    assert(fs.existsSync(path.join(fixtureDir, 'file.bak')), 'file.bak must still exist in dryRun');
    assert(fs.existsSync(path.join(fixtureDir, 'design.fig')), 'design.fig must still exist in dryRun');
    assert(fs.existsSync(path.join(fixtureDir, 'wp-content/uploads/wc-logs/error.log')), 'wc-logs must still exist in dryRun');
    assert(fs.existsSync(path.join(fixtureDir, 'scratch/temp.txt')), 'scratch must still exist in dryRun');
    assert(fs.existsSync(path.join(fixtureDir, 'wp-content/themes/twentytwentyone/style.css')), 'twentytwentyone must still exist in dryRun');
    assert(fs.existsSync(path.join(fixtureDir, 'wp-content/plugins/hello.php')), 'hello.php must still exist in dryRun');
  } finally {
    fs.rmSync(fixtureDir, { recursive: true, force: true });
  }
});

// -----------------------------------------------------------------------------
// Test 3: Active Twenty* Theme Protection
// -----------------------------------------------------------------------------
await runAsyncTest('Test 3: If a Twenty* theme is the active theme, it is protected and NOT cleaned', async () => {
  const fixtureDir = createFixture('active-twenty');

  try {
    // Here twentytwentytwo is set as the active theme
    const options = {
      activePlugins: ['akismet/akismet.php'],
      activeTheme: 'twentytwentytwo'
    };

    const result = await cleanProject(fixtureDir, options);

    // twentytwentyone should be cleaned, but twentytwentytwo MUST be protected!
    assert(!fs.existsSync(path.join(fixtureDir, 'wp-content/themes/twentytwentyone')), 'twentytwentyone should be cleaned');
    assert(fs.existsSync(path.join(fixtureDir, 'wp-content/themes/twentytwentytwo/style.css')), 'twentytwentytwo MUST be protected when active');
    assert(result.skippedWhitelisted.some(t => t.includes('twentytwentytwo')), 'skippedWhitelisted must contain twentytwentytwo');
  } finally {
    fs.rmSync(fixtureDir, { recursive: true, force: true });
  }
});

// -----------------------------------------------------------------------------
// Test 3b: Parent theme declared via Template: header in active child theme is protected
// -----------------------------------------------------------------------------
await runAsyncTest('Test 3b: Parent Twenty* theme declared via Template header in active child theme is protected', async () => {
  const fixtureDir = createFixture('active-child-parent-twenty');

  try {
    fs.writeFileSync(
      path.join(fixtureDir, 'wp-content/themes/active-theme/style.css'),
      '/* Theme Name: Active Child\nTemplate: twentytwentytwo\n*/',
      'utf8'
    );

    await cleanProject(fixtureDir, {
      activePlugins: ['akismet/akismet.php'],
      activeTheme: 'active-theme'
    });

    assert(!fs.existsSync(path.join(fixtureDir, 'wp-content/themes/twentytwentyone')), 'unused twentytwentyone should be cleaned');
    assert(fs.existsSync(path.join(fixtureDir, 'wp-content/themes/twentytwentytwo/style.css')), 'parent theme twentytwentytwo MUST be protected');
  } finally {
    fs.rmSync(fixtureDir, { recursive: true, force: true });
  }
});

// -----------------------------------------------------------------------------
// Test 4: Active hello.php Protection
// -----------------------------------------------------------------------------
await runAsyncTest('Test 4: If hello.php is explicitly active, it is NOT cleaned', async () => {
  const fixtureDir = createFixture('active-hello');

  try {
    const options = {
      activePlugins: ['hello.php', 'akismet/akismet.php'],
      activeTheme: 'active-theme'
    };

    const result = await cleanProject(fixtureDir, options);

    assert(fs.existsSync(path.join(fixtureDir, 'wp-content/plugins/hello.php')), 'hello.php must NOT be cleaned when active');
    assert(result.skippedWhitelisted.some(p => p.includes('hello.php')), 'skippedWhitelisted must contain hello.php');
  } finally {
    fs.rmSync(fixtureDir, { recursive: true, force: true });
  }
});

// -----------------------------------------------------------------------------
// Test 5: Optional cleanInactivePlugins flag
// -----------------------------------------------------------------------------
await runAsyncTest('Test 5: cleanInactivePlugins: true cleans all inactive plugins including inactive folder plugins', async () => {
  const fixtureDir = createFixture('clean-inactive-plugins');

  try {
    const options = {
      cleanInactivePlugins: true,
      activePlugins: ['akismet/akismet.php'],
      activeTheme: 'active-theme'
    };

    const result = await cleanProject(fixtureDir, options);

    // akismet is active -> kept
    assert(fs.existsSync(path.join(fixtureDir, 'wp-content/plugins/akismet/akismet.php')), 'akismet must be kept');
    // my-active-plugin and my-inactive-plugin are not in activePlugins
    // With cleanInactivePlugins: true, both should be cleaned!
    assert(!fs.existsSync(path.join(fixtureDir, 'wp-content/plugins/my-inactive-plugin')), 'my-inactive-plugin must be cleaned');
    assert(!fs.existsSync(path.join(fixtureDir, 'wp-content/plugins/my-active-plugin')), 'my-active-plugin was not passed as active, so it should be cleaned with cleanInactivePlugins: true');
  } finally {
    fs.rmSync(fixtureDir, { recursive: true, force: true });
  }
});

// -----------------------------------------------------------------------------
// Test 6: Project root safety guard
// -----------------------------------------------------------------------------
await runAsyncTest('Test 6: Safety guards against invalid projectPath or non-existent directories', async () => {
  await assert.rejects(
    async () => {
      await cleanProject('');
    },
    /projectPath is required/
  );

  await assert.rejects(
    async () => {
      await cleanProject('C:\\non_existent_folder_path_xyz_123');
    },
    /does not exist/
  );
});

// -----------------------------------------------------------------------------
// Test 7: Shared detectActiveWordPress helper (wp-detect.mjs)
// -----------------------------------------------------------------------------
await runAsyncTest('Test 7: Shared detectActiveWordPress passes DB credentials via stdin JSON and rejects invalid prefix', async () => {
  const fixtureDir = createFixture('wp-detect');
  try {
    // Missing wp-config.php returns empty fallback
    assert.deepStrictEqual(detectActiveWordPress(fixtureDir), { activePlugins: [], activeTheme: null });

    // Valid wp-config.php passes credentials via stdin JSON (never in argv)
    fs.writeFileSync(
      path.join(fixtureDir, 'wp-config.php'),
      `<?php
define('DB_NAME', 'acme_db');
define('DB_USER', 'acme_user');
define('DB_PASSWORD', 's3cr3t!pass');
define('DB_HOST', '127.0.0.1:3307');
$table_prefix = 'wp_';
`,
      'utf8'
    );

    let capturedArgs = null;
    let capturedStdin = null;
    const detected = detectActiveWordPress(fixtureDir, {
      phpBin: '/mock/php',
      runner: (bin, args, opts) => {
        assert.strictEqual(bin, '/mock/php');
        capturedArgs = args;
        capturedStdin = opts.input;
        return JSON.stringify({
          active_plugins: ['acme-custom-plugin/acme-custom-plugin.php'],
          active_theme: 'acme-child'
        });
      }
    });

    assert.deepStrictEqual(detected, {
      activePlugins: ['acme-custom-plugin/acme-custom-plugin.php'],
      activeTheme: 'acme-child'
    });
    assert.ok(!capturedArgs.join(' ').includes('s3cr3t!pass'), 'DB password must never be in argv');
    const parsedStdin = JSON.parse(capturedStdin);
    assert.strictEqual(parsedStdin.host, '127.0.0.1');
    assert.strictEqual(parsedStdin.port, 3307);
    assert.strictEqual(parsedStdin.name, 'acme_db');
    assert.strictEqual(parsedStdin.pass, 's3cr3t!pass');
    assert.strictEqual(parsedStdin.prefix, 'wp_');

    // Invalid table prefix falls back safely without invoking PHP
    fs.writeFileSync(
      path.join(fixtureDir, 'wp-config.php'),
      `<?php
define('DB_NAME', 'acme_db');
define('DB_USER', 'acme_user');
define('DB_PASSWORD', 'pass');
define('DB_HOST', 'localhost');
$table_prefix = 'wp_; DROP TABLE users;--';
`,
      'utf8'
    );
    let runnerInvoked = false;
    const rejected = detectActiveWordPress(fixtureDir, {
      phpBin: '/mock/php',
      runner: () => {
        runnerInvoked = true;
        return '{}';
      }
    });
    assert.strictEqual(runnerInvoked, false, 'Runner must not be invoked on invalid table prefix');
    assert.deepStrictEqual(rejected, { activePlugins: [], activeTheme: null });
  } finally {
    fs.rmSync(fixtureDir, { recursive: true, force: true });
  }
});

console.log('\n===================================================');
console.log(`Summary: ${passCount} PASSED, ${failCount} FAILED out of ${passCount + failCount} tests`);
console.log('===================================================');

if (failCount > 0) {
  process.exit(1);
}
