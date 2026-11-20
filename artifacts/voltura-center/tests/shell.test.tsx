import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import { LangProvider } from '../src/lib/i18n';
import { CartProvider } from '../src/lib/cart';
import { ThemeProvider } from '../src/lib/theme';
import { Shell } from '../src/components/shell';

vi.mock('@workspace/api-client-react', () => ({
  customFetch: vi.fn(),
  useListCategories: () => ({ data: [{ id: '3', nameArabic: 'سماعات', nameEnglish: 'Headsets', slug: 'headsets', sortOrder: 0 }] }),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  document.documentElement.classList.remove('dark');
});

function renderShell(path = '/') {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('scrollTo', () => {});
  const location = memoryLocation({ path, record: true });
  render(
    <ThemeProvider><LangProvider><CartProvider>
      <Router hook={location.hook}><Shell><p>content</p></Shell></Router>
    </CartProvider></LangProvider></ThemeProvider>,
  );
  return location;
}

describe('Shell header', () => {
  it('submits header search to the store with the query', () => {
    const location = renderShell();
    const form = screen.getAllByRole('search')[0]!;
    fireEvent.change(within(form).getByRole('searchbox'), { target: { value: 'ماوس لاسلكي' } });
    fireEvent.submit(form);
    expect(location.history.at(-1)).toBe(`/store?q=${encodeURIComponent('ماوس لاسلكي')}`);
  });

  it('ignores an empty search', () => {
    const location = renderShell();
    fireEvent.submit(screen.getAllByRole('search')[0]!);
    expect(location.history.at(-1)).toBe('/');
  });

  it('toggles dark mode from the header', () => {
    renderShell();
    fireEvent.click(screen.getAllByRole('button', { name: 'تبديل الوضع الداكن' })[0]!);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('keeps the logo, menu button and footer links to store, tracking and cart', () => {
    renderShell();
    expect(screen.getByTestId('link-logo')).toBeTruthy();
    expect(screen.getByTestId('button-menu')).toBeTruthy();
    const footer = screen.getByRole('contentinfo');
    const hrefs = within(footer).getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(expect.arrayContaining(['/store', '/track', '/cart']));
    expect(screen.queryByText(/لوحة|admin/i)).toBeNull();
  });
  it('has no header search on /store, where the page has its own search', () => {
    renderShell('/store');
    expect(screen.queryAllByRole('search')).toHaveLength(0);
  });
});
