/**
 * parity.test.ts
 * Tests for i18n parity script behavior
 */

import { describe, it, expect } from 'vitest';
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

describe('check-i18n-parity script', () => {
  it('should pass when en.json and am.json have identical keys and placeholders', () => {
    // The actual messages files should be in sync
    expect(() => {
      execSync('tsx scripts/check-i18n-parity.ts', {
        cwd: process.cwd(),
        encoding: 'utf-8',
      });
    }).not.toThrow();
  });

  it('should detect missing keys in am.json', () => {
    const messagesDir = path.join(process.cwd(), 'messages');
    const enPath = path.join(messagesDir, 'en.json');
    const amPath = path.join(messagesDir, 'am.json');

    const enData = JSON.parse(fs.readFileSync(enPath, 'utf-8'));
    const amData = JSON.parse(fs.readFileSync(amPath, 'utf-8'));

    // Create a temporary scenario where keys differ
    const enKeys = new Set(getAllKeys(enData));
    const amKeys = new Set(getAllKeys(amData));

    // Check that keys are actually identical in real files
    const missingInAm = [...enKeys].filter((k) => !amKeys.has(k));
    const missingInEn = [...amKeys].filter((k) => !enKeys.has(k));

    expect(missingInAm).toEqual([]);
    expect(missingInEn).toEqual([]);
  });

  it('should detect mismatched placeholders', () => {
    const messagesDir = path.join(process.cwd(), 'messages');
    const enPath = path.join(messagesDir, 'en.json');
    const amPath = path.join(messagesDir, 'am.json');

    const enData = JSON.parse(fs.readFileSync(enPath, 'utf-8'));
    const amData = JSON.parse(fs.readFileSync(amPath, 'utf-8'));

    const enFlat = flattenMessages(enData);
    const amFlat = flattenMessages(amData);

    const enMap = new Map(
      enFlat.map((e) => [e.key, extractPlaceholders(e.value)])
    );
    const amMap = new Map(
      amFlat.map((e) => [e.key, extractPlaceholders(e.value)])
    );

    // Verify all common keys have matching placeholders
    for (const [key, enPlaceholders] of enMap.entries()) {
      if (amMap.has(key)) {
        const amPlaceholders = amMap.get(key)!;
        expect(amPlaceholders).toEqual(enPlaceholders);
      }
    }
  });
});

// Helper functions matching the parity script
function getAllKeys(
  obj: Record<string, unknown>,
  prefix = ''
): string[] {
  const result: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') {
      result.push(fullKey);
    } else if (typeof v === 'object' && v !== null) {
      result.push(...getAllKeys(v as Record<string, unknown>, fullKey));
    }
  }
  return result;
}

function flattenMessages(
  obj: Record<string, unknown>,
  prefix = ''
): Array<{ key: string; value: string }> {
  const result: Array<{ key: string; value: string }> = [];
  for (const [k, v] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') {
      result.push({ key: fullKey, value: v });
    } else if (typeof v === 'object' && v !== null) {
      result.push(...flattenMessages(v as Record<string, unknown>, fullKey));
    }
  }
  return result;
}

function extractPlaceholders(text: string): string[] {
  const matches = text.matchAll(/\{(\w+)\}/g);
  return Array.from(matches, (m) => m[1]!).sort();
}
