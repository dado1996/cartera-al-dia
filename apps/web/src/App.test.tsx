import { describe, expect, it, afterEach, beforeEach, vi } from 'vitest';

import { render, screen } from '@testing-library/react';
import { App } from './App';

describe('App', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          status: 'ok',
          timestamp: '2026-12-08T12:00:00.000Z',
        }),
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders the application heading', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', {
        name: 'Monorepo starter',
      }),
    ).toBeInTheDocument();
  });

  it('displays the API health status', async () => {
    render(<App />);

    expect(await screen.findByRole('status')).toHaveTextContent('API: ok');
  });
});
