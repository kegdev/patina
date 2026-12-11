import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { NotConfigured } from './NotConfigured';

describe('NotConfigured', () => {
  it('names each missing variable and links to the setup guide', () => {
    render(<NotConfigured missing={['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_APP_ID']} />);
    expect(screen.getByText('VITE_FIREBASE_API_KEY')).toBeInTheDocument();
    expect(screen.getByText('VITE_FIREBASE_APP_ID')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /setup guide/i })).toHaveAttribute(
      'href',
      expect.stringContaining('docs/setup.md'),
    );
  });
});
