import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');

describe('PWA 构建与子路径验收烟雾测试', () => {
  it('构建产物 dist/index.html 存在且非空，无硬编码根路径 404', () => {
    const indexPath = path.join(DIST, 'index.html');
    expect(fs.existsSync(indexPath)).toBe(true);
    const html = fs.readFileSync(indexPath, 'utf8');
    expect(html.length).toBeGreaterThan(200);
    expect(html).toContain('viewport-fit=cover');
    expect(html).toContain('manifest.webmanifest');
    // 确认未使用会破坏 GitHub Pages 子路径的裸 /assets/ 路径或 MSYS 误转义路径
    expect(html).not.toMatch(/src="\/assets\//);
    expect(html).not.toMatch(/href="\/assets\//);
    expect(html).not.toContain('Program Files');
  });

  it('PWA manifest.webmanifest 与 sw.js 存在于 dist 且 JSON 合法', () => {
    const manifestPath = path.join(DIST, 'manifest.webmanifest');
    const swPath = path.join(DIST, 'sw.js');
    expect(fs.existsSync(manifestPath)).toBe(true);
    expect(fs.existsSync(swPath)).toBe(true);

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('./');
    expect(Array.isArray(manifest.icons)).toBe(true);
    expect(manifest.icons.length).toBeGreaterThanOrEqual(2);

    for (const icon of manifest.icons) {
      const iconRel = icon.src.replace(/^\.\//, '');
      expect(fs.existsSync(path.join(DIST, iconRel))).toBe(true);
    }
  });
});
