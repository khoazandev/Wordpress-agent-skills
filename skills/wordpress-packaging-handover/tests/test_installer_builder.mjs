/**
 * Test Suite: Automated 1-Click Installer Builder (installer_builder.mjs)
 * Module: scripts\installer_builder.mjs
 */

import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { buildInstaller } from '../scripts/installer_builder.mjs';

console.log('=== RUNNING INSTALLER BUILDER TEST SUITE ===\n');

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

import { findBinary } from '../scripts/lib/find-binary.mjs';

const PHP_CLI = findBinary('php');

/**
 * Helper to build a temporary WordPress fixture directory
 */
function createProjectFixture(dbName = 'mock_project_db') {
  const tempDir = path.join(os.tmpdir(), `wp-installer-proj-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  fs.mkdirSync(tempDir, { recursive: true });

  const wpConfigContent = `<?php
define( 'DB_NAME', '${dbName}' );
define( 'DB_USER', 'mock_user' );
define( 'DB_PASSWORD', 'mock_pass' );
define( 'DB_HOST', 'localhost' );
define( 'DB_CHARSET', 'utf8mb4' );
define( 'DB_COLLATE', '' );

$table_prefix = 'wp_';
`;
  fs.writeFileSync(path.join(tempDir, 'wp-config.php'), wpConfigContent, 'utf8');
  return tempDir;
}

/**
 * Helper to build a temporary target directory
 */
function createTargetFixture() {
  const tempDir = path.join(os.tmpdir(), `wp-installer-out-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  fs.mkdirSync(tempDir, { recursive: true });
  return tempDir;
}

async function runSuite() {
  // Test 1: Default buildInstaller generates 16-hex authToken, creates setup.php, and replaces all placeholders
  await runAsyncTest('Test 1: Default buildInstaller generates 16-hex authToken, creates setup.php, and replaces all placeholders with zero curly braces remaining', async () => {
    const projectDir = createProjectFixture('mock_project_db');
    const targetDir = createTargetFixture();

    const result = await buildInstaller(projectDir, targetDir);

    assert.ok(result, 'Expected return object');
    assert.ok(typeof result.authToken === 'string', 'authToken should be string');
    assert.strictEqual(result.authToken.length, 16, 'authToken should be exactly 16 characters');
    assert.match(result.authToken, /^[0-9a-f]{16}$/i, 'authToken should be hexadecimal');

    const expectedSetupPath = path.join(targetDir, 'setup.php');
    assert.strictEqual(result.installerPath, expectedSetupPath, 'installerPath should point to targetDir/setup.php');
    assert.ok(fs.existsSync(expectedSetupPath), 'setup.php must exist in target directory');

    const content = fs.readFileSync(expectedSetupPath, 'utf8');
    assert.ok(!content.includes('{{'), 'No double opening curly braces should remain in setup.php');
    assert.ok(!content.includes('}}'), 'No double closing curly braces should remain in setup.php');

    assert.ok(content.includes(result.authToken), 'Generated authToken should be present in setup.php');
    assert.ok(content.includes('mock_project_db'), 'DB name should be present in setup.php');
    assert.ok(content.includes('mock_project_db_database.sql'), 'Default SQL filename should be present in setup.php');

    // Clean up
    fs.rmSync(projectDir, { recursive: true, force: true });
    fs.rmSync(targetDir, { recursive: true, force: true });
  });

  // Test 2: Custom authToken and sqlFilename injection
  await runAsyncTest('Test 2: Custom options (authToken and sqlFilename) are properly injected', async () => {
    const projectDir = createProjectFixture('custom_store');
    const targetDir = createTargetFixture();

    const result = await buildInstaller(projectDir, targetDir, {
      authToken: 'custom-secret-key-123',
      sqlFilename: 'custom_db.sql'
    });

    assert.strictEqual(result.authToken, 'custom-secret-key-123', 'Should use provided custom authToken');
    assert.strictEqual(result.installerPath, path.join(targetDir, 'setup.php'));

    const content = fs.readFileSync(result.installerPath, 'utf8');
    assert.ok(content.includes('custom-secret-key-123'), 'Custom authToken must be present');
    assert.ok(content.includes('custom_db.sql'), 'Custom sqlFilename must be present');
    assert.ok(content.includes('custom_store'), 'DB name must be present');
    assert.ok(!content.includes('{{'), 'No double opening curly braces remain');
    assert.ok(!content.includes('}}'), 'No double closing curly braces remain');

    // Clean up
    fs.rmSync(projectDir, { recursive: true, force: true });
    fs.rmSync(targetDir, { recursive: true, force: true });
  });

  // Test 3: PHP syntax validation with php -l
  await runAsyncTest('Test 3: Verify PHP syntax of generated setup.php using PHP CLI (php -l)', async () => {
    if (!PHP_CLI) {
      console.log('       [SKIP] Test 3: PHP CLI not found, skipping syntax linting.');
      return;
    }
    const projectDir = createProjectFixture('syntax_check_db');
    const targetDir = createTargetFixture();

    const result = await buildInstaller(projectDir, targetDir);
    const lintOutput = execFileSync(PHP_CLI, ['-l', result.installerPath], { encoding: 'utf8' });

    assert.match(lintOutput, /No syntax errors detected/, 'PHP linter should detect no syntax errors');

    // Clean up
    fs.rmSync(projectDir, { recursive: true, force: true });
    fs.rmSync(targetDir, { recursive: true, force: true });
  });

  // Test 4: Functional verification of injected constants in isolated PHP runtime
  await runAsyncTest('Test 4: Functional verification of generated constants in isolated PHP runtime', async () => {
    if (!PHP_CLI) {
      console.log('       [SKIP] Test 4: PHP CLI not found, skipping functional verification.');
      return;
    }
    const projectDir = createProjectFixture('eval_check_db');
    const targetDir = createTargetFixture();

    const result = await buildInstaller(projectDir, targetDir, {
      authToken: 'token_eval_998877',
      sqlFilename: 'eval_backup.sql'
    });

    const runnerScript = `<?php
define('SETUP_TESTING_MODE', true);
require_once '${result.installerPath.replace(/\\/g, '/')}';
echo json_encode([
    'auth' => defined('SETUP_AUTH_TOKEN') ? SETUP_AUTH_TOKEN : null,
    'db'   => defined('SETUP_DEFAULT_DB') ? SETUP_DEFAULT_DB : null,
    'sql'  => defined('SETUP_SQL_FILE') ? SETUP_SQL_FILE : null,
    'ts'   => defined('SETUP_GENERATED_AT') ? SETUP_GENERATED_AT : null,
]);
`;
    const runnerPath = path.join(targetDir, 'eval_runner.php');
    fs.writeFileSync(runnerPath, runnerScript, 'utf8');

    const output = execFileSync(PHP_CLI, [runnerPath], { encoding: 'utf8' });
    const parsed = JSON.parse(output.trim());

    assert.strictEqual(parsed.auth, 'token_eval_998877');
    assert.strictEqual(parsed.db, 'eval_check_db');
    assert.strictEqual(parsed.sql, 'eval_backup.sql');
    assert.ok(typeof parsed.ts === 'string' || typeof parsed.ts === 'number');
    assert.ok(parseInt(parsed.ts, 10) > 1700000000);

    // Clean up
    fs.rmSync(projectDir, { recursive: true, force: true });
    fs.rmSync(targetDir, { recursive: true, force: true });
  });

  // Test 5: Custom defaultDbName option overrides wp-config.php DB_NAME
  await runAsyncTest('Test 5: Custom defaultDbName option overrides wp-config.php DB_NAME', async () => {
    const projectDir = createProjectFixture('wp_initial_db');
    const targetDir = createTargetFixture();

    const result = await buildInstaller(projectDir, targetDir, {
      defaultDbName: 'overridden_db_name'
    });

    const content = fs.readFileSync(result.installerPath, 'utf8');
    assert.ok(content.includes('overridden_db_name'), 'Should include overridden DB name');
    assert.ok(content.includes('overridden_db_name_database.sql'), 'Default SQL filename should reflect overridden DB name');
    assert.ok(!content.includes('wp_initial_db'), 'Should not use wp-config DB name when overridden');

    // Clean up
    fs.rmSync(projectDir, { recursive: true, force: true });
    fs.rmSync(targetDir, { recursive: true, force: true });
  });

  // Test 6: Auto-creates targetDir if it does not already exist
  await runAsyncTest('Test 6: Auto-creates targetDir recursively if not already existent', async () => {
    const projectDir = createProjectFixture('mkdir_check_db');
    const nestedBaseDir = path.join(os.tmpdir(), `wp-nested-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
    const nonExistentTargetDir = path.join(nestedBaseDir, 'sub1', 'sub2');

    assert.strictEqual(fs.existsSync(nonExistentTargetDir), false);

    const result = await buildInstaller(projectDir, nonExistentTargetDir);
    assert.ok(fs.existsSync(result.installerPath));

    // Clean up
    fs.rmSync(projectDir, { recursive: true, force: true });
    fs.rmSync(nestedBaseDir, { recursive: true, force: true });
  });

  // Test 6b: Escapes single quotes and backslashes when injecting placeholders into PHP
  await runAsyncTest('Test 6b: Escapes single quotes and backslashes in injected PHP constants', async () => {
    const projectDir = createProjectFixture('escape_check_db');
    const targetDir = createTargetFixture();
    try {
      const trickyToken = "abc'def\\ghi";
      const result = await buildInstaller(projectDir, targetDir, { authToken: trickyToken });
      const content = fs.readFileSync(result.installerPath, 'utf8');
      assert.ok(content.includes("define('SETUP_AUTH_TOKEN', 'abc\\'def\\\\ghi');"), 'Must escape quotes and backslashes in PHP string literal');
    } finally {
      fs.rmSync(projectDir, { recursive: true, force: true });
      fs.rmSync(targetDir, { recursive: true, force: true });
    }
  });

  // Test 6c: Hardening assertions on generated setup.php (Host header validation, POST-only self_destruct, uniform htmlspecialchars)
  await runAsyncTest('Test 6c: Generated setup.php enforces Host regex, proxy opt-in flag, POST-only self_destruct, and uniform htmlspecialchars flags', async () => {
    const projectDir = createProjectFixture('hardening_check_db');
    const targetDir = createTargetFixture();
    try {
      const result = await buildInstaller(projectDir, targetDir);
      const content = fs.readFileSync(result.installerPath, 'utf8');

      // 1. Strict HTTP_HOST validation regex and explicit proxy trust flag
      assert.ok(content.includes("preg_match('/^[a-z0-9.-]+(:\\d+)?$/i'"), 'setup.php must validate HTTP_HOST with strict regex');
      assert.ok(content.includes('SETUP_TRUST_PROXY_HEADERS') && content.includes('WP_TRUST_PROXY_HEADERS'), 'setup.php must gate X-Forwarded-Proto behind explicit trust flag');

      // 2. No query-string token auth; POST auth + PHP session hardening + CSRF + Referrer-Policy
      assert.ok(!content.includes("$_GET['key']"), 'setup.php must NOT read auth token from $_GET[\'key\']');
      assert.ok(!content.includes("$_GET['token']"), 'setup.php must NOT read auth token from $_GET[\'token\']');
      assert.ok(!content.includes('<form method="GET"'), 'setup.php must NOT use GET form for authentication');
      assert.ok(content.includes("header('Referrer-Policy: no-referrer')"), 'setup.php must send Referrer-Policy: no-referrer header');
      assert.ok(content.includes('<meta name="referrer" content="no-referrer">'), 'setup.php must include no-referrer meta tag');
      assert.ok(content.includes('session_regenerate_id(true)'), 'setup.php must regenerate session ID on authentication');
      assert.ok(content.includes("'httponly' => true"), 'session cookie must set HttpOnly');
      assert.ok(content.includes("'samesite' => 'Strict'"), 'session cookie must set SameSite=Strict');
      assert.ok(content.includes("'secure' => $is_https"), 'session cookie must set Secure when HTTPS');
      assert.ok(content.includes('setup_verify_csrf_token('), 'setup.php must verify CSRF token on state-changing POST actions');
      assert.ok(content.includes('<input type="hidden" name="action" value="authenticate">'), 'auth form must submit via POST action=authenticate');
      assert.ok(content.includes('<input type="hidden" name="action" value="do_install">'), 'install form must submit via POST action=do_install');
      assert.ok(content.includes('<input type="hidden" name="csrf_token"'), 'forms must include hidden csrf_token input');
      assert.ok(!content.includes('<input type="hidden" name="token"'), 'post-auth forms must NOT embed raw auth token in hidden inputs');
      assert.ok(!content.includes('?action=self_destruct'), 'setup.php must NOT contain GET links to ?action=self_destruct');
      assert.ok(content.includes('<input type="hidden" name="action" value="self_destruct">'), 'setup.php must submit self_destruct via POST form');
      assert.ok(content.includes("($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST'"), 'state-changing handlers must reject non-POST requests');
      assert.ok(content.includes('http_response_code(405)'), 'state-changing handlers must return 405 for non-POST requests');
      assert.ok(content.includes("header('Allow: POST')"), '405 response must include Allow: POST header');

      // 3. Every htmlspecialchars(...) call includes ENT_QUOTES, 'UTF-8'
      const hscCalls = [];
      let idx = 0;
      while ((idx = content.indexOf('htmlspecialchars(', idx)) !== -1) {
        let depth = 0;
        let end = idx + 'htmlspecialchars'.length;
        for (; end < content.length; end++) {
          if (content[end] === '(') depth++;
          else if (content[end] === ')') {
            depth--;
            if (depth === 0) { end++; break; }
          }
        }
        hscCalls.push(content.slice(idx, end));
        idx = end;
      }
      assert.ok(hscCalls.length >= 10, `Expected at least 10 htmlspecialchars calls, got ${hscCalls.length}`);
      for (const call of hscCalls) {
        assert.ok(
          call.includes("ENT_QUOTES, 'UTF-8'"),
          `htmlspecialchars call missing ENT_QUOTES, 'UTF-8': ${call}`
        );
      }

      // 4. If PHP CLI is available, verify detect_current_url(), is_https_request(), session auth, and CSRF helpers
      if (PHP_CLI) {
        const probeScript = `<?php
define('SETUP_TESTING_MODE', true);
require_once '${result.installerPath.replace(/\\/g, '/')}';
$_SERVER['HTTP_HOST'] = 'evil.com/path@inject';
$_SERVER['SERVER_NAME'] = 'safe.local';
$_SERVER['SCRIPT_NAME'] = '/setup.php';
$_SERVER['HTTP_X_FORWARDED_PROTO'] = 'https';
$url1 = detect_current_url();
$https1 = is_https_request();
$_SERVER['HTTP_HOST'] = 'demo.local:8080';
$url2 = detect_current_url();
define('SETUP_TRUST_PROXY_HEADERS', true);
$url3 = detect_current_url();
$https3 = is_https_request();
$_SESSION = [];
$auth_before = setup_is_authenticated();
$csrf1 = setup_get_csrf_token();
$csrf_ok = setup_verify_csrf_token($csrf1);
$csrf_bad = setup_verify_csrf_token('wrong-csrf-token');
setup_mark_authenticated();
$auth_after = setup_is_authenticated();
$csrf2 = setup_get_csrf_token();
echo json_encode([
    'url1' => $url1,
    'url2' => $url2,
    'url3' => $url3,
    'https1' => $https1,
    'https3' => $https3,
    'auth_before' => $auth_before,
    'auth_after' => $auth_after,
    'csrf_ok' => $csrf_ok,
    'csrf_bad' => $csrf_bad,
    'csrf_rotated' => ($csrf1 !== $csrf2 && strlen($csrf2) === 64),
]);
`;
        const probePath = path.join(targetDir, 'hardening_probe.php');
        fs.writeFileSync(probePath, probeScript, 'utf8');
        const out = JSON.parse(execFileSync(PHP_CLI, [probePath], { encoding: 'utf8' }).trim());
        assert.strictEqual(out.url1, 'http://safe.local', 'Forged HTTP_HOST must fall back and ignore untrusted X-Forwarded-Proto');
        assert.strictEqual(out.url2, 'http://demo.local:8080', 'Valid host:port must be accepted over http when proxy untrusted');
        assert.strictEqual(out.url3, 'https://demo.local:8080', 'X-Forwarded-Proto must be honored when SETUP_TRUST_PROXY_HEADERS is true');
        assert.strictEqual(out.https1, false, 'Untrusted X-Forwarded-Proto must not enable HTTPS');
        assert.strictEqual(out.https3, true, 'Trusted X-Forwarded-Proto must enable HTTPS');
        assert.strictEqual(out.auth_before, false, 'Session must start unauthenticated');
        assert.strictEqual(out.auth_after, true, 'setup_mark_authenticated must authenticate session');
        assert.strictEqual(out.csrf_ok, true, 'Valid CSRF token must verify');
        assert.strictEqual(out.csrf_bad, false, 'Invalid CSRF token must be rejected');
        assert.strictEqual(out.csrf_rotated, true, 'CSRF token must rotate on authentication');
      }
    } finally {
      fs.rmSync(projectDir, { recursive: true, force: true });
      fs.rmSync(targetDir, { recursive: true, force: true });
    }
  });

  // Test 7: Safety guards against missing projectPath, non-existent directory, missing wp-config.php, and missing targetDir
  await runAsyncTest('Test 7: Safety guards against missing projectPath, non-existent directory, missing wp-config.php, and missing targetDir', async () => {
    const validTargetDir = createTargetFixture();
    const validProjectDir = createProjectFixture('guards_db');

    // 1. Missing projectPath
    await assert.rejects(
      async () => await buildInstaller(null, validTargetDir),
      /Invalid project path/i
    );
    await assert.rejects(
      async () => await buildInstaller('', validTargetDir),
      /Invalid project path/i
    );

    // 2. Non-existent projectPath
    await assert.rejects(
      async () => await buildInstaller('C:\\path_does_not_exist_xyz_123', validTargetDir),
      /Project path not found/i
    );

    // 3. Project path without wp-config.php
    const emptyProjDir = path.join(os.tmpdir(), `wp-empty-${Date.now()}`);
    fs.mkdirSync(emptyProjDir, { recursive: true });
    await assert.rejects(
      async () => await buildInstaller(emptyProjDir, validTargetDir),
      /wp-config\.php not found/i
    );
    fs.rmSync(emptyProjDir, { recursive: true, force: true });

    // 4. Missing targetDir
    await assert.rejects(
      async () => await buildInstaller(validProjectDir, null),
      /Invalid target directory/i
    );
    await assert.rejects(
      async () => await buildInstaller(validProjectDir, ''),
      /Invalid target directory/i
    );

    // Clean up
    fs.rmSync(validProjectDir, { recursive: true, force: true });
    fs.rmSync(validTargetDir, { recursive: true, force: true });
  });

  console.log('\n===================================================');
  console.log(`Summary: ${passCount} PASSED, ${failCount} FAILED out of ${passCount + failCount} tests`);
  console.log('===================================================');

  if (failCount > 0) {
    process.exit(1);
  }
}

runSuite().catch((err) => {
  console.error('Unhandled suite error:', err);
  process.exit(1);
});
