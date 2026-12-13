/**
 * Shared WordPress Active State Detector (wp-detect.mjs)
 * Module: scripts/lib/wp-detect.mjs
 *
 * Inspects wp-config.php (via readDbConfig) and queries wp_options over PHP PDO
 * using JSON over stdin (no credentials in argv, no code interpolation).
 */

import { execFileSync } from 'node:child_process';
import { readDbConfig } from '../db_sanitizer.mjs';
import { findBinary } from './find-binary.mjs';

const DETECT_ACTIVE_PHP = `
try {
  $cfg = json_decode(file_get_contents('php://stdin'), true);
  if (!is_array($cfg)) exit(1);
  $host = (string)($cfg['host'] ?? 'localhost');
  $port = (int)($cfg['port'] ?? 3306);
  $prefix = (string)($cfg['prefix'] ?? 'wp_');
  if (!preg_match('/^[A-Za-z0-9_]+$/', $prefix)) exit(1);
  $dsn = 'mysql:host=' . $host . ';port=' . $port . ';dbname=' . (string)$cfg['name'] . ';charset=utf8mb4';
  $pdo = new PDO($dsn, (string)$cfg['user'], (string)$cfg['pass'], [
    PDO::ATTR_TIMEOUT => 2,
    PDO::ATTR_ERRMODE => PDO::ERRMODE_SILENT
  ]);
  $stmt = $pdo->query("SELECT option_name, option_value FROM \`{$prefix}options\` WHERE option_name IN ('active_plugins', 'stylesheet', 'template')");
  if (!$stmt) exit(1);
  $data = ['active_plugins' => [], 'active_theme' => null];
  while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
    if ($row['option_name'] === 'active_plugins') {
      $val = @unserialize($row['option_value'], ['allowed_classes' => false]);
      if (is_array($val)) {
        $data['active_plugins'] = array_values($val);
      }
    } elseif ($row['option_name'] === 'stylesheet' && !empty($row['option_value'])) {
      $data['active_theme'] = $row['option_value'];
    } elseif ($row['option_name'] === 'template' && empty($data['active_theme'])) {
      $data['active_theme'] = $row['option_value'];
    }
  }
  echo json_encode($data);
} catch (Throwable $e) {
  exit(1);
}
`;

/**
 * Detects active plugins and theme from WordPress database if available.
 *
 * @param {string} projectPath - WordPress root directory containing wp-config.php
 * @param {object} [options={}] - Optional dependency overrides for testing ({ phpBin, runner })
 * @returns {{ activePlugins: string[], activeTheme: string | null }}
 */
export function detectActiveWordPress(projectPath, options = {}) {
  const fallback = { activePlugins: [], activeTheme: null };

  try {
    const dbConfig = readDbConfig(projectPath);
    if (!/^[A-Za-z0-9_]+$/.test(dbConfig.tablePrefix)) {
      return fallback;
    }

    const phpBin = options.phpBin || findBinary('php');
    if (!phpBin) {
      return fallback;
    }

    const runner = options.runner || execFileSync;
    const payload = JSON.stringify({
      host: dbConfig.dbHost,
      port: dbConfig.dbPort,
      name: dbConfig.dbName,
      user: dbConfig.dbUser,
      pass: dbConfig.dbPassword,
      prefix: dbConfig.tablePrefix
    });

    const stdout = runner(phpBin, ['-r', DETECT_ACTIVE_PHP], {
      input: payload,
      timeout: 3000,
      encoding: 'utf8'
    });
    const parsed = JSON.parse(String(stdout).trim());
    return {
      activePlugins: Array.isArray(parsed.active_plugins) ? parsed.active_plugins : [],
      activeTheme: parsed.active_theme || null
    };
  } catch {
    return fallback;
  }
}
