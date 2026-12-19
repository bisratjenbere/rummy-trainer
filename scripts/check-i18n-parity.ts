#!/usr/bin/env tsx
/**
 * check-i18n-parity.ts
 * Verifies that en.json and am.json have identical keys and placeholder names.
 * Runs recursively through nested objects.
 */

import * as fs from 'fs';
import * as path from 'path';

interface Messages {
  [key: string]: string | Messages;
}

interface FlatEntry {
  key: string;
  value: string;
  placeholders: string[];
}

/**
 * Recursively flatten nested message objects.
 * @param obj The message object (possibly nested)
 * @param prefix Current key path prefix
 * @returns Array of { key, value, placeholders }
 */
function flattenMessages(obj: Messages, prefix = ''): FlatEntry[] {
  const result: FlatEntry[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') {
      const placeholders = extractPlaceholders(v);
      result.push({ key: fullKey, value: v, placeholders });
    } else {
      result.push(...flattenMessages(v, fullKey));
    }
  }
  return result;
}

/**
 * Extract placeholder names from ICU-style message string.
 * Example: "Hello {name}, you have {count} items" → ["name", "count"]
 */
function extractPlaceholders(text: string): string[] {
  const matches = text.matchAll(/\{(\w+)\}/g);
  return Array.from(matches, (m) => m[1]!).sort();
}

function main() {
  const messagesDir = path.join(process.cwd(), 'messages');
  const enPath = path.join(messagesDir, 'en.json');
  const amPath = path.join(messagesDir, 'am.json');

  if (!fs.existsSync(enPath)) {
    console.error(`Error: ${enPath} not found.`);
    process.exit(1);
  }
  if (!fs.existsSync(amPath)) {
    console.error(`Error: ${amPath} not found.`);
    process.exit(1);
  }

  const enData: Messages = JSON.parse(fs.readFileSync(enPath, 'utf-8'));
  const amData: Messages = JSON.parse(fs.readFileSync(amPath, 'utf-8'));

  const enFlat = flattenMessages(enData);
  const amFlat = flattenMessages(amData);

  const enKeys = new Set(enFlat.map((e) => e.key));
  const amKeys = new Set(amFlat.map((e) => e.key));

  const missingInAm = [...enKeys].filter((k) => !amKeys.has(k));
  const missingInEn = [...amKeys].filter((k) => !enKeys.has(k));

  let hasError = false;

  if (missingInAm.length > 0) {
    console.error('❌ Keys in en.json but missing in am.json:');
    missingInAm.forEach((k) => console.error(`  - ${k}`));
    hasError = true;
  }

  if (missingInEn.length > 0) {
    console.error('❌ Keys in am.json but missing in en.json:');
    missingInEn.forEach((k) => console.error(`  - ${k}`));
    hasError = true;
  }

  // Check placeholder parity for common keys
  const enMap = new Map(enFlat.map((e) => [e.key, e.placeholders]));
  const amMap = new Map(amFlat.map((e) => [e.key, e.placeholders]));

  for (const key of enKeys) {
    if (amKeys.has(key)) {
      const enPlaceholders = enMap.get(key)!;
      const amPlaceholders = amMap.get(key)!;
      if (JSON.stringify(enPlaceholders) !== JSON.stringify(amPlaceholders)) {
        console.error(
          `❌ Placeholder mismatch for key "${key}":\n  en: [${enPlaceholders.join(', ')}]\n  am: [${amPlaceholders.join(', ')}]`
        );
        hasError = true;
      }
    }
  }

  if (hasError) {
    console.error('\n❌ i18n parity check failed.');
    process.exit(1);
  }

  console.log('✅ i18n parity check passed.');
}

main();
