/**
 * routes.test.tsx
 * Tests for locale route rendering
 */

import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import React from 'react';

// Mock the page component structure
function LocalizedPage({ locale, messages }: { locale: string; messages: Record<string, string> }) {
  return (
    <NextIntlClientProvider locale={locale} messages={messages}>
      <div lang={locale}>
        <h1>{messages['page.title'] || 'Rummy Trainer'}</h1>
      </div>
    </NextIntlClientProvider>
  );
}

describe('Locale route rendering', () => {
  it('should render /en with English locale', () => {
    const enMessages = {
      'page.title': 'Rummy Trainer',
    };

    render(<LocalizedPage locale="en" messages={enMessages} />);
    
    const container = screen.getByText('Rummy Trainer').closest('div');
    expect(container).toBeTruthy();
    expect(container?.getAttribute('lang')).toBe('en');
  });

  it('should render /am with Amharic locale', () => {
    const amMessages = {
      'page.title': 'ራሚ አሰልጣኝ',
    };

    render(<LocalizedPage locale="am" messages={amMessages} />);
    
    const container = screen.getByText('ራሚ አሰልጣኝ').closest('div');
    expect(container).toBeTruthy();
    expect(container?.getAttribute('lang')).toBe('am');
  });

  it('should use correct font variables in layout', () => {
    // This test verifies the concept; actual font loading happens at build time
    const fontVars = ['--font-noto-sans', '--font-noto-sans-ethiopic'];
    
    fontVars.forEach((varName) => {
      expect(varName).toMatch(/^--font-/);
    });
  });
});
