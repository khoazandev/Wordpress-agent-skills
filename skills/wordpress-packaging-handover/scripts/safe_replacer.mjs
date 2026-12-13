/**
 * Module Safe Serialized URL Replacer (safe_replacer.mjs)
 * Module: scripts/safe_replacer.mjs
 * 
 * Thuật toán tìm kiếm & thay thế URL an toàn cho WordPress:
 * - Thay thế chính xác trong các trường PHP Serialized (s:<byte_count>:"<string>";)
 * - Tự động tính toán lại độ dài byte UTF-8 bằng Buffer.byteLength() (chuẩn PHP serialize)
 * - Đảm bảo không làm hỏng cấu trúc dữ liệu serialized của Flatsome UX Builder, WooCommerce, ACF
 * - Hỗ trợ cả chuỗi escape trong MySQL Dump (s:<len>:\"<string>\";)
 * - Đồng thời thay thế an toàn các URL không nằm trong serialize (URL thô trong SQL / post_content)
 */

import { Buffer } from 'node:buffer';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Escape một chuỗi theo quy ước MySQL string literal (mysqldump / PDO::quote).
 */
function escapeMysqlString(str) {
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    switch (ch) {
      case '\0': out += '\\0'; break;
      case '\n': out += '\\n'; break;
      case '\r': out += '\\r'; break;
      case '\\': out += '\\\\'; break;
      case "'": out += "\\'"; break;
      case '"': out += '\\"'; break;
      case '\x1a': out += '\\Z'; break;
      default: out += ch; break;
    }
  }
  return out;
}

/**
 * Quét một token PHP serialized string kể từ sau dấu mở ngoặc kép (`"` hoặc `\"`),
 * hỗ trợ đầy đủ SQL-escaped sequences (`\"`, `\'`, `\\`, `\n`, `\r`, `\t`, `\0`, `\Z`)
 * và tính độ dài byte UTF-8 trên giá trị đã unescape.
 */
function scanSerializedToken(rawContent, contentStart, declaredLen, isSqlEscaped) {
  const closingDelim = isSqlEscaped ? '\\";' : '";';
  if (rawContent.indexOf(closingDelim, contentStart) === -1) {
    return null;
  }

  let pos = contentStart;
  let byteCount = 0;
  let unescaped = '';
  let firstFallback = null;

  while (pos < rawContent.length) {
    if (rawContent.startsWith(closingDelim, pos)) {
      if (byteCount === declaredLen) {
        return {
          rawInner: rawContent.slice(contentStart, pos),
          unescaped,
          endPos: pos + closingDelim.length
        };
      }
      if (!firstFallback) {
        firstFallback = {
          rawInner: rawContent.slice(contentStart, pos),
          unescaped,
          endPos: pos + closingDelim.length
        };
      }
      if (byteCount > declaredLen) {
        break;
      }
    } else if (byteCount > declaredLen && firstFallback) {
      break;
    }

    if (isSqlEscaped && rawContent[pos] === '\\' && pos + 1 < rawContent.length) {
      const next = rawContent[pos + 1];
      let ch;
      switch (next) {
        case '0': ch = '\0'; break;
        case 'b': ch = '\b'; break;
        case 'n': ch = '\n'; break;
        case 'r': ch = '\r'; break;
        case 't': ch = '\t'; break;
        case 'Z': ch = '\x1a'; break;
        case '\\': ch = '\\'; break;
        case "'": ch = "'"; break;
        case '"': ch = '"'; break;
        default: ch = next; break;
      }
      unescaped += ch;
      byteCount += Buffer.byteLength(ch, 'utf8');
      pos += 2;
    } else {
      const cp = rawContent.codePointAt(pos);
      const ch = String.fromCodePoint(cp);
      unescaped += ch;
      byteCount += Buffer.byteLength(ch, 'utf8');
      pos += ch.length;
    }
  }

  return firstFallback;
}

/**
 * Thay thế URL an toàn trong nội dung WordPress (hỗ trợ cả serialized data và raw strings)
 *
 * @param {string} rawContent - Chuỗi văn bản thô (có thể là JSON, SQL dump, post_content, hoặc serialized string)
 * @param {string} oldUrl - URL cũ cần tìm kiếm
 * @param {string} newUrl - URL mới thay thế
 * @returns {string} Chuỗi sau khi đã thay thế an toàn với độ dài byte được cập nhật chuẩn xác
 */
export function safeReplaceSerialized(rawContent, oldUrl, newUrl) {
  if (typeof rawContent !== 'string' || typeof oldUrl !== 'string' || typeof newUrl !== 'string') {
    return rawContent;
  }
  const escapedOldUrl = escapeMysqlString(oldUrl);
  if (!oldUrl || oldUrl === newUrl || (!rawContent.includes(oldUrl) && !rawContent.includes(escapedOldUrl))) {
    return rawContent;
  }

  const escapedNewUrl = escapeMysqlString(newUrl);

  // Regex nhận diện đầu cấu trúc serialized string: s:<length>:" hoặc s:<length>:\"
  const regex = /s:(\d+):(\\"|")/g;
  let result = '';
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(rawContent)) !== null) {
    const [header, lenStr, quote] = match;
    const matchIndex = match.index;
    const declaredLen = parseInt(lenStr, 10);
    const isSqlEscaped = quote === '\\"';
    const contentStart = matchIndex + header.length;

    const scanned = scanSerializedToken(rawContent, contentStart, declaredLen, isSqlEscaped);
    if (!scanned) {
      continue;
    }

    const { rawInner, unescaped, endPos } = scanned;

    // 1. Xử lý đoạn văn bản không phải serialized nằm trước token hiện tại
    if (matchIndex > lastIndex) {
      const nonSerialized = rawContent.slice(lastIndex, matchIndex);
      result += nonSerialized.replaceAll(oldUrl, newUrl);
    }

    // 2. Xử lý token serialized hiện tại
    if (unescaped.includes(oldUrl)) {
      const replacedUnescaped = unescaped.replaceAll(oldUrl, newUrl);
      const newByteLen = Buffer.byteLength(replacedUnescaped, 'utf8');
      let replacedOutput;
      if (isSqlEscaped) {
        replacedOutput = rawInner.includes(escapedOldUrl)
          ? rawInner.replaceAll(escapedOldUrl, escapedNewUrl)
          : escapeMysqlString(replacedUnescaped);
      } else {
        replacedOutput = replacedUnescaped;
      }
      result += `s:${newByteLen}:${quote}${replacedOutput}${quote};`;
    } else {
      result += rawContent.slice(matchIndex, endPos);
    }

    lastIndex = endPos;
    regex.lastIndex = endPos;
  }

  // 3. Xử lý đoạn văn bản không phải serialized còn lại ở cuối chuỗi
  if (lastIndex < rawContent.length) {
    const trailing = rawContent.slice(lastIndex);
    result += trailing.replaceAll(oldUrl, newUrl);
  }

  return result;
}

// Hỗ trợ thực thi trực tiếp từ CLI nếu cần test nhanh hoặc chạy file
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  if (args.length < 3) {
    console.log('Cách dùng: node safe_replacer.mjs <file_hoac_chuoi> <oldUrl> <newUrl>');
    process.exit(0);
  }

  const [inputTarget, searchUrl, replaceUrl] = args;
  if (fs.existsSync(inputTarget)) {
    const content = fs.readFileSync(inputTarget, 'utf8');
    const replaced = safeReplaceSerialized(content, searchUrl, replaceUrl);
    fs.writeFileSync(inputTarget, replaced, 'utf8');
    console.log(`Đã thay thế an toàn file: ${inputTarget}`);
  } else {
    console.log(safeReplaceSerialized(inputTarget, searchUrl, replaceUrl));
  }
}
