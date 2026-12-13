# WordPress Agent Skills

[English](README.md)

[![CI](https://github.com/khoazandev/Wordpress-agent-skills/actions/workflows/ci.yml/badge.svg)](https://github.com/khoazandev/Wordpress-agent-skills/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js >= 20](https://img.shields.io/badge/Node.js-%3E%3D20-339933?logo=node.js&logoColor=white)](package.json)
[![Zero Runtime Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)](package.json)

**Gói kỹ năng (skill pack) WordPress đa agent không phụ thuộc thư viện ngoài kèm bộ cài đặt nguyên tử (atomic installer) cho Antigravity, Claude Code và Codex** — chuẩn hóa quy trình làm việc agency với Flatsome, code `functions.php` không hardcode và đóng gói bàn giao 1-click bảo mật cho khách hàng.

Phát triển và duy trì bởi **Lê Văn Khoa** ([@khoazandev](https://github.com/khoazandev)), Frontend / Full-Stack Developer.

<!-- TODO: demo link (ví dụ: video/asciinema ghi lại quá trình cài đặt & đóng gói bàn giao) -->
<!-- TODO: screenshots (ví dụ: bảng kế hoạch --dry-run, bảng tổng kết bàn giao, CI matrix) -->

---

## Cài Đặt Nhanh

Xem trước kế hoạch cài đặt (`--dry-run` không ghi bất kỳ file nào lên ổ đĩa), sau đó cài cho Antigravity, Claude Code và Codex chỉ bằng một lệnh:

```bash
npx github:khoazandev/Wordpress-agent-skills --dry-run
npx github:khoazandev/Wordpress-agent-skills
```

---

## Tính Năng Chính

- **5 Skill Chuyên Biệt Cho Agency WordPress**: Bao phủ từ định tuyến tác vụ (`wp-agency-router`), kiến trúc CSS Flatsome, chuẩn thiết kế UX Builder, quy tắc `functions.php` không hardcode đến tự động đóng gói bàn giao — đồng thời chủ động nhường các tác vụ WordPress core (blocks, REST, WP-CLI, performance) cho `wordpress-router` của gói upstream `WordPress/agent-skills` mà không sao chép mã nguồn upstream.
- **Phân Phối Đa Agent**: Cung cấp sẵn plugin manifest gốc (`plugin.json`, `.claude-plugin/`, `.codex-plugin/`) kết hợp CLI installer đa nền tảng hỗ trợ cài đặt toàn cục (global) hoặc theo từng dự án (`--project`) cho **Antigravity**, **Claude Code** và **Codex**.
- **Bộ Cài Đặt Nguyên Tử (Atomic) Có Backup & Rollback**: Staging skill vào thư mục tạm cùng file marker sở hữu (`.wordpress-agent-skills.json`), đổi tên nguyên tử bằng `renameSync`, tự động rollback khi có lỗi và sao lưu thư mục cũ không do gói quản lý khi dùng `--force`.
- **Pipeline Tự Động Đóng Gói Bàn Giao (`wordpress-packaging-handover`)**: Dọn rác dev/thiết kế đối chiếu whitelist `active_plugins` từ database, vá dynamic URL vào `wp-config.php`, export MySQL qua `mysqldump` hoặc PHP PDO fallback, tìm-thay thế URL an toàn cho chuỗi PHP serialized (chuẩn UTF-8 byte-length) và tạo bộ cài `setup.php` phòng thủ 5 tầng.
- **Bộ Kiểm Định 6 Quy Tắc (`V1`–`V6`) & Git Hooks**: Kiểm tra chặt chẽ YAML frontmatter, đường dẫn tham chiếu nội bộ skill, tính nhất quán phiên bản giữa các manifest, đăng ký router, mã hóa UTF-8 (chặn BOM / UTF-16) và quét rò rỉ đường dẫn cá nhân/denylist trên cả working tree (`pre-commit`) lẫn toàn bộ lịch sử Git (`pre-push`, CI `--history`).
- **Bộ Test Thuần Node & CI Đa Hệ Điều Hành**: 14 bộ test tự động chạy bằng `node --test` (không cần framework ngoài), được kiểm chứng trên Ubuntu và Windows với Node.js 20, 22, 24 cùng kiểm tra cú pháp PHP 8.2.

---

## Danh Sách 5 Skill

| Skill | Dùng Khi Nào | Quy Chuẩn / Khả Năng Cốt Lõi | Môi Trường Mục Tiêu |
|---|---|---|---|
| **`wp-agency-router`** | Điểm vào định tuyến cho mọi tác vụ WordPress agency/khách hàng | Đọc `style.css` / `wp-config.php`, điều phối 4 skill nội bộ, chạy chuỗi kiểm tra trước bàn giao và nhường tác vụ core cho upstream `wordpress-router` | WordPress 6.0+, PHP 7.4+ |
| **`flatsome-css-architecture`** | Viết, refactor hoặc sửa lỗi giao diện CSS trên Flatsome child theme | Sửa tại chỗ (không lặp selector), đặt media query cạnh rule desktop, chuẩn BEM, tự căn giữa container (`max-width: 1260px`), kế thừa tự nhiên không ép class thẻ con, cấm tuyệt đối `style="..."` | WordPress 6.0+, Flatsome 3.x |
| **`flatsome-uxbuilder-design`** | Dựng trang, section landing page trên Flatsome UX Builder | Bắt buộc dùng shortcode gốc (`[section]`, `[row]`, `[col]`, `[ux_text]`), cấm bịa shortcode, đặt nội dung trang trực tiếp trong `post_content` (chỉ dùng UX Block cho thành phần tái sử dụng) để khách sửa trực quan | WordPress 6.0+, Flatsome 3.x UX Builder |
| **`wordpress-functions-zero-hardcode`** | Viết hoặc review `functions.php`, shortcode, CPT, ACF hoặc truy vấn nghiệp vụ | Cấm hardcode giá/số lượng/chi nhánh, cấm giả lập trạng thái đặt chỗ bằng `rand`/`crc32`, cấm hotlink ảnh ngoài, dùng `filemtime` thay vì `time()` để cache-busting | WordPress 6.0+, PHP 7.4+, ACF / WooCommerce |
| **`wordpress-packaging-handover`** | Đóng gói, sao lưu, migrate hoặc bàn giao website WordPress | CLI 5 bước bằng Node.js (`handover.mjs`): dọn rác thông minh, vá `wp-config.php` dynamic URL, dump DB + thay URL serialized an toàn, sinh `setup.php` bảo mật 5 tầng, nén parent/child theme kèm báo cáo dung lượng kép MiB/MB | WordPress 5.8+, PHP 7.4+, Node.js >= 20 |

---

## Kiến Trúc Hệ Thống

```mermaid
flowchart TD
    Repo["Repository Root (ESM, 0 runtime deps)"]

    subgraph Distribution["Phân Phối Đa Agent"]
        CLI["scripts/install.mjs<br/>(npx github:khoazandev/Wordpress-agent-skills)"]
        Targets["scripts/lib/targets.mjs<br/>(Phân giải đường dẫn Global / --project)"]
        FS["scripts/lib/fs-utils.mjs<br/>(Staging, atomic rename, rollback, backup)"]
        Manifests["Plugin Manifests<br/>(plugin.json, .claude-plugin/, .codex-plugin/)"]
    end

    subgraph Agents["Đích Cài Đặt Theo Agent"]
        AG["Antigravity<br/>(~/.gemini/config/skills hoặc .agents/skills)"]
        CC["Claude Code<br/>(~/.claude/skills hoặc .claude/skills)"]
        CX["Codex<br/>(~/.codex/skills hoặc .agents/skills)"]
    end

    subgraph Skills["5 Skill WordPress Agency (skills/)"]
        Router["wp-agency-router"]
        CSS["flatsome-css-architecture"]
        UX["flatsome-uxbuilder-design"]
        FN["wordpress-functions-zero-hardcode"]
        HO["wordpress-packaging-handover<br/>(handover.mjs: clean → patch → dump → setup.php → zip)"]
        Upstream["Upstream wordpress-router<br/>(Core, Blocks, REST, WP-CLI)"]
    end

    subgraph Quality["Kiểm Định & Đảm Bảo Chất Lượng"]
        Val["scripts/validate-skills.mjs<br/>(V1–V6 + quét lịch sử --history)"]
        Hooks[".githooks/ (pre-commit, pre-push)"]
        Tests["scripts/run-tests.mjs<br/>(14 bộ test qua node --test)"]
    end

    Repo --> CLI
    Repo --> Manifests
    CLI --> Targets --> FS
    FS --> AG
    FS --> CC
    FS --> CX
    Manifests -.-> AG
    Manifests -.-> CC
    Manifests -.-> CX

    AG & CC & CX --> Router
    Router --> CSS
    Router --> UX
    Router --> FN
    Router --> HO
    Router -.->|tác vụ ngoài phạm vi agency| Upstream

    Hooks --> Val
    Repo --> Val
    Repo --> Tests
```

---

## Tech Stack

- **Runtime & CLI**: Node.js `>=20` (ES Modules thuần, `"type": "module"`, không phụ thuộc package npm ngoài — chỉ dùng các module chuẩn `node:fs`, `node:path`, `node:os`, `node:crypto`, `node:child_process`, `node:test`, `node:assert`).
- **WordPress / Template Bàn Giao**: PHP `7.4+` (được lint cú pháp bằng PHP `8.2` trên CI), MySQL (`mysqldump` CLI kèm phương án dự phòng PHP PDO theo chunk).
- **Tự Động Hóa & CI**: GitHub Actions (Ubuntu & Windows × Node 20, 22, 24), Git hooks (`.githooks/pre-commit`, `.githooks/pre-push`).

---

## Điểm Nhấn Kỹ Thuật & Các Đánh Đổi

1. **Bộ Cài Đặt Nguyên Tử Không Phụ Thuộc Thư Viện Ngoài (`scripts/lib/fs-utils.mjs`, `scripts/install.mjs`)**
   Skill được sao chép vào thư mục staging `.wordpress-agent-skills-staging` kèm file marker `.wordpress-agent-skills.json` rồi hoán đổi bằng `renameSync`, tự rollback nếu lỗi và chỉ di chuyển thư mục xung đột sang `~/.wordpress-agent-skills/backups/<timestamp>/<agent>/<name>/` (có fallback xử lý `EXDEV` khác phân vùng) khi người dùng bật `--force`. Không kéo thêm dependency giúp lệnh `npx github:...` khởi chạy nhanh và loại bỏ rủi ro chuỗi cung ứng.

2. **Thay Thế URL Chuẩn Byte-Length Cho PHP Serialized & Bộ Cài `setup.php` Phòng Thủ 5 Tầng (`skills/wordpress-packaging-handover/`)**
   Thay chuỗi SQL thông thường làm lệch độ dài byte `s:<len>:"...";` của Flatsome UX Builder và ACF; `safe_replacer.mjs` phân tích token serialized và tính lại độ dài byte UTF-8 (xử lý cả ký tự escape SQL và tiếng Việt có dấu). Với `setup.php`, thiết kế chủ động bỏ cơ chế truyền `?token=` qua URL để tránh lộ log/Referer, thay bằng xác thực `POST` 16 ký tự hex + PHP session (`HttpOnly`, `SameSite=Strict`) + CSRF + tự hết hạn 24 giờ + tự khóa chống chạy lại + tự hủy 3 cấp tương thích Windows/Apache.

3. **Quét Rò Rỉ Dữ Liệu Riêng Tư Trên Toàn Bộ Lịch Sử Git (`scripts/validate-skills.mjs`, `scripts/lib/leak-scan.mjs`)**
   Để ngăn đường dẫn máy cá nhân hoặc tên khách hàng lọt lên repo công khai, `validate-skills.mjs` quét cả working tree lẫn các blob đã khử trùng lặp qua `git rev-list --all` (`--history`). Bộ so khớp denylist chuẩn hóa dấu tiếng Việt (`NFD` + `đ -> d`) và bỏ ký tự đặc biệt nhằm bắt cả biến thể viết liền/không dấu, đồng thời chỉ in số thứ tự mục vi phạm để không làm lộ từ khóa bí mật trên log CI.

4. **Parser Frontmatter Đơn Dòng Nghiêm Ngặt (`scripts/lib/frontmatter.mjs`)**
   Thay vì phụ thuộc một thư viện YAML đầy đủ vốn có sai khác phân tích giữa các agent, bộ parser ~160 dòng không dependency bắt buộc `description` dùng chuỗi dấu ngoặc kép trên một dòng, chặn block scalar/khóa trùng lặp và báo chính xác số dòng lỗi — đảm bảo 3 môi trường Antigravity, Claude Code và Codex đọc metadata đồng nhất.

5. **CI Đa Hệ Điều Hành Chuẩn Bảo Mật Chuỗi Cung Ứng Được Kiểm Chứng Bằng Test (`.github/workflows/ci.yml`, `tests/validate.test.mjs`)**
   Toàn bộ GitHub Actions đều ghim cứng commit SHA 40 ký tự với quyền tối thiểu `permissions: contents: read`; đồng thời bộ unit test tự động kiểm tra các ràng buộc này, cờ `"private": true` trong `package.json`, và tiền tố `github:` trên mọi lệnh `npx` trong tài liệu để phát hiện hồi quy ngay lập tức.

---

## Cài Đặt & Sử Dụng

### Cài Đặt Theo Từng Agent

| Agent | Lệnh Cài Đặt | Lệnh Cập Nhật |
|---|---|---|
| **Cả 3 Agent (CLI)** | `npx github:khoazandev/Wordpress-agent-skills` | Chạy lại lệnh |
| **Antigravity (Plugin)** | `git clone https://github.com/khoazandev/Wordpress-agent-skills ~/.gemini/config/plugins/wordpress-agent-skills` | `git -C ~/.gemini/config/plugins/wordpress-agent-skills pull` |
| **Claude Code (Plugin)** | `/plugin marketplace add khoazandev/Wordpress-agent-skills` rồi `/plugin install wordpress-agent-skills@wordpress-agent-skills` | `/plugin marketplace update wordpress-agent-skills` |
| **Codex (CLI)** | `npx github:khoazandev/Wordpress-agent-skills --agents=codex` *(cách thay thế chưa kiểm chứng: `codex plugin marketplace add khoazandev/Wordpress-agent-skills` + `codex plugin add wordpress-agent-skills`)* | Chạy lại lệnh |
| **Theo Từng Repo Dự Án** | `npx github:khoazandev/Wordpress-agent-skills --project .` *(commit thư mục `.agents/skills` / `.claude/skills` được tạo ra)* | Chạy lại lệnh |

### Tùy Chọn CLI Cài Đặt

```text
Usage:
  node scripts/install.mjs [options]
  npx github:khoazandev/Wordpress-agent-skills [options]

Options:
  --agents=<list>     antigravity,claude,codex (mặc định: cả ba)
  --project=<path>    cài vào repo dự án thay vì thư mục global
  --skills=<list>     chỉ cài các skill được chỉ định (mặc định: tất cả)
  --dry-run           in kế hoạch thao tác, không ghi lên ổ đĩa
  --uninstall         gỡ các skill được quản lý bởi công cụ này (có file marker)
  --force             sao lưu và thay thế thư mục xung đột / bỏ qua kiểm tra plugin
  --help              hiển thị hướng dẫn

Exit codes:
  0  thành công
  1  tham số không hợp lệ hoặc lỗi thực thi
  2  vẫn còn xung đột chưa xử lý (các thư mục skill không có marker được giữ nguyên)
```

### Thư Mục Đích

| Agent | Đích Toàn Cục (Global) | Đích Dự Án (`--project`) |
|---|---|---|
| **Antigravity** | `~/.gemini/config/skills` *(hoặc `~/.gemini/antigravity/skills`)* | `<project>/.agents/skills` |
| **Claude Code** | `~/.claude/skills` | `<project>/.claude/skills` |
| **Codex** | `~/.codex/skills` | `<project>/.agents/skills` |

### Gỡ Cài Đặt

```bash
npx github:khoazandev/Wordpress-agent-skills --uninstall
```

Lệnh chỉ gỡ các thư mục skill có chứa marker `.wordpress-agent-skills.json`. Để gỡ hoàn toàn đăng ký plugin gốc:
- **Antigravity**: Xóa thư mục `~/.gemini/config/plugins/wordpress-agent-skills`.
- **Claude Code**: Chạy `/plugin uninstall wordpress-agent-skills@wordpress-agent-skills`.

---

## Chạy Local & Biến Môi Trường

### Yêu Cầu

- **Node.js >= 20** (không cần chạy `npm install` — không có dependency ngoài).
- **PHP CLI và `mysqldump`** chỉ cần khi chạy trực tiếp các script của `wordpress-packaging-handover` trên dự án WordPress thật.

### Thiết Lập Cho Người Đóng Góp

```bash
git clone https://github.com/khoazandev/Wordpress-agent-skills.git
cd Wordpress-agent-skills
npm run setup-hooks        # Kích hoạt .githooks (chạy TRƯỚC commit đầu tiên)
npm run validate           # Chạy kiểm định V1-V6 trên working tree
npm test                   # Chạy toàn bộ 14 bộ test
```

### Biến Môi Trường Tùy Chọn

Repo không yêu cầu file `.env`. Các biến môi trường tùy chọn được script đọc trực tiếp khi cần ghi đè:

| Biến | Phạm Vi | Mục Đích |
|---|---|---|
| `WAS_HOME` | Installer | Ghi đè thư mục home (hữu ích khi test cô lập / dry-run) |
| `WAS_DEBUG` | Installer | Đặt bằng `1` để in đầy đủ stack trace khi có lỗi |
| `ANTIGRAVITY_SKILLS_DIR` | Installer | Ghi đè thư mục skill global của Antigravity |
| `CLAUDE_CONFIG_DIR` | Installer | Ghi đè thư mục gốc `~/.claude` |
| `CODEX_HOME` | Installer | Ghi đè thư mục gốc `~/.codex` |
| `PHP_BIN`, `MYSQLDUMP_BIN`, `MYSQL_BIN` | Skill handover | Chỉ định đường dẫn tường minh tới binary PHP / MySQL nếu không nằm trong `PATH` hoặc XAMPP/Laragon |

---

## Kiểm Thử & Đảm Bảo Chất Lượng

```bash
# Kiểm định frontmatter (V1), đường dẫn skill (V2), rò rỉ dữ liệu (V3), manifest (V4), router (V5), UTF-8/BOM (V6)
npm run validate

# Kiểm định toàn bộ lịch sử commit/blob Git (bắt buộc chạy local khi merge fork PR)
npm run validate -- --history

# Chạy toàn bộ 14 bộ unit & integration test (6 bộ ở root + 8 bộ của skill handover)
npm test

# Kiểm tra nhanh cài đặt theo dự án ở chế độ dry-run
node scripts/install.mjs --dry-run --project ./tmp-check
```

GitHub Actions (`.github/workflows/ci.yml`) tự động chạy kiểm tra cú pháp template PHP 8.2 (`php -l`), kiểm định toàn bộ lịch sử Git, toàn bộ `npm test` và kiểm thử `--dry-run` trên cả `ubuntu-latest` và `windows-latest` với Node.js `20`, `22` và `24`.

Xem thêm [Hướng dẫn viết Skill](docs/authoring-guide.md) và [AGENTS.md](AGENTS.md) để nắm chi tiết quy chuẩn đóng góp.

---

## Giấy Phép

Phát hành theo [Giấy phép MIT](LICENSE).
