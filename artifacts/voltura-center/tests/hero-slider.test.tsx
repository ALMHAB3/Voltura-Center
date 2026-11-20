import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { HeroSlide } from '@workspace/api-client-react';
import { HeroSlider } from '../src/components/home/hero-slider';

vi.mock('@workspace/api-client-react', () => ({ customFetch: vi.fn() }));

class NoopObserver { observe() {} unobserve() {} disconnect() {} }
const slide = (id: string): HeroSlide => ({
  id, imageUrl: `/objects/${id}.webp`, titleArabic: `شريحة ${id}`, subtitleArabic: null, ctaLabelArabic: null, linkUrl: null, active: true, sortOrder: 0,
});

function renderSlider() {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  vi.stubGlobal('ResizeObserver', NoopObserver);
  vi.stubGlobal('IntersectionObserver', NoopObserver);
  return render(<HeroSlider slides={[slide('a'), slide('b')]} />);
}

afterEach(() => vi.unstubAllGlobals());

describe('HeroSlider autoplay control', () => {
  it('offers a visible pause/play button (WCAG 2.2.2)', () => {
    renderSlider();
    const button = screen.getByRole('button', { name: 'إيقاف التشغيل التلقائي' });
    fireEvent.click(button);
    expect(screen.getByRole('button', { name: 'تشغيل التلقائي' })).toBeTruthy();
  });

  it('stops autoplay once the shopper touches the slider', () => {
    const { container } = renderSlider();
    fireEvent.pointerDown(container.querySelector('[aria-roledescription="carousel"] > div')!);
    expect(screen.getByRole('button', { name: 'تشغيل التلقائي' })).toBeTruthy();
  });
});
