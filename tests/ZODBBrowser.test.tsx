/**
 * Rendering tests for the ZODBBrowser component (jsdom).
 *
 * Goal: validate the rendering of both views (`info` and `history`) and a few
 * key interactions, while producing LCOV coverage consumed by Sonar.
 */
import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { ZODBBrowser } from '../package/ZODBBrowser.tsx';
import type { ZODBBrowserProps } from '../package/types.ts';

describe('ZODBBrowser — vue info', () => {
  const infoProps: ZODBBrowserProps = {
    view: 'info',
    path: '/app/config',
    breadcrumbs: [
      { label: 'app', target: '#zodbbrowser?oid=1' },
      { label: 'config' },
    ],
    pickleSize: 128,
    objectType: 'MyContent',
    latest: true,
    attributes: [
      { name: 'title', value: '<span>Hello</span>' },
      { name: 'enabled', value: '<span>True</span>' },
    ],
    items: [{ name: 'child', value: '<span>obj</span>' }],
    pickleData: 'RAW-PICKLE',
    objectIdHex: '0x01',
  };

  it('rend le conteneur, le type et les sections', () => {
    const { container } = render(<ZODBBrowser {...infoProps} />);
    expect(container.querySelector('.zodbbrowser')).not.toBeNull();
    expect(screen.getByText('MyContent')).toBeTruthy();
    // Breadcrumb
    expect(screen.getByText('app')).toBeTruthy();
    expect(screen.getByText('config')).toBeTruthy();
    // Attributes (labels end with ":")
    expect(screen.getByText('title:')).toBeTruthy();
    expect(screen.getByText('enabled:')).toBeTruthy();
  });

  it('filtre les attributs via "hide all" puis "show all"', () => {
    const { container } = render(<ZODBBrowser {...infoProps} />);
    const checkboxes = () =>
      Array.from(container.querySelectorAll<HTMLInputElement>('input.filter'));
    expect(checkboxes().every((cb) => cb.checked)).toBe(true);

    fireEvent.click(screen.getByText('hide all'));
    expect(checkboxes().some((cb) => cb.checked)).toBe(false);

    fireEvent.click(screen.getByText('show all'));
    expect(checkboxes().every((cb) => cb.checked)).toBe(true);
  });

  it('affiche "There are none." quand une section est vide', () => {
    render(<ZODBBrowser view="info" path="/" attributes={[]} items={[]} />);
    expect(screen.getAllByText('There are none.').length).toBeGreaterThanOrEqual(1);
  });
});
