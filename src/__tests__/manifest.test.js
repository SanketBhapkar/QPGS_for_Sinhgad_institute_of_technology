/**
 * Static analysis tests for manifest.json
 * Tests: required fields, icon sizes, display mode, screenshots fix
 */

const fs = require('fs');
const path = require('path');

const manifestPath = path.resolve(__dirname, '..', '..', 'public', 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));

describe('manifest.json', () => {
  describe('Required fields', () => {
    test('has name field', () => {
      expect(manifest.name).toBeDefined();
      expect(manifest.name.length).toBeGreaterThan(0);
    });

    test('has short_name field', () => {
      expect(manifest.short_name).toBeDefined();
    });

    test('has start_url', () => {
      expect(manifest.start_url).toBe('/');
    });

    test('has display mode set to standalone', () => {
      expect(manifest.display).toBe('standalone');
    });

    test('has scope', () => {
      expect(manifest.scope).toBe('/');
    });

    test('has theme_color', () => {
      expect(manifest.theme_color).toBeDefined();
      expect(manifest.theme_color).toMatch(/^#/);
    });

    test('has background_color', () => {
      expect(manifest.background_color).toBeDefined();
    });
  });

  describe('Icons', () => {
    test('has at least 2 icons (192x192 and 512x512)', () => {
      expect(manifest.icons.length).toBeGreaterThanOrEqual(2);
    });

    test('has 192x192 icon (required for Android Chrome)', () => {
      const icon192 = manifest.icons.find(i => i.sizes === '192x192');
      expect(icon192).toBeDefined();
      expect(icon192.type).toBe('image/png');
    });

    test('has 512x512 icon', () => {
      const icon512 = manifest.icons.find(i => i.sizes === '512x512');
      expect(icon512).toBeDefined();
      expect(icon512.type).toBe('image/png');
    });

    test('icon files exist in public directory', () => {
      const publicDir = path.resolve(__dirname, '..', '..', 'public');
      manifest.icons.forEach(icon => {
        const iconPath = path.join(publicDir, icon.src);
        expect(fs.existsSync(iconPath)).toBe(true);
      });
    });

    test('does NOT have invalid screenshots using logo', () => {
      // Screenshots were removed because they used the logo image
      if (manifest.screenshots) {
        manifest.screenshots.forEach(s => {
          expect(s.src).not.toContain('Mobile_LOGO.png');
        });
      }
    });
  });

  describe('Categories', () => {
    test('has categories', () => {
      expect(manifest.categories).toBeDefined();
      expect(Array.isArray(manifest.categories)).toBe(true);
    });
  });
});
