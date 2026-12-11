import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

// Simulates the failure seen in development: the lazy map module fails to import.
vi.mock('./google/GoogleMap', () => {
  throw new Error('Failed to fetch dynamically imported module');
});

import { MapView } from './MapView';

describe('MapView', () => {
  it('shows the fallback instead of blanking the page when the map module fails to load', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <div>
        <h1>Still here</h1>
        <MapView fallback={<p>Spot list</p>} />
      </div>,
    );
    expect(await screen.findByText(/map could not load/i)).toBeInTheDocument();
    expect(screen.getByText('Spot list')).toBeInTheDocument();
    expect(screen.getByText('Still here')).toBeInTheDocument();
  });
});
