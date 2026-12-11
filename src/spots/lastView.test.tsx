import { render, screen } from '@testing-library/react';
import { MemoryRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { getLastView, setLastView } from './lastView';

function Where() {
  const l = useLocation();
  return <output>{l.pathname + l.search}</output>;
}

// Mirrors the "/" route in App.tsx.
function Home() {
  const { search } = useLocation();
  return <Navigate to={{ pathname: `/${getLastView()}`, search }} replace />;
}

const renderAt = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => localStorage.clear());

describe('last view', () => {
  it('defaults to the map', () => {
    expect(getLastView()).toBe('map');
    renderAt('/');
    expect(screen.getByRole('status')).toHaveTextContent('/map');
  });

  it('opens the list when it was used last, keeping filters', () => {
    setLastView('list');
    renderAt('/?tags=pyrex');
    expect(screen.getByRole('status')).toHaveTextContent('/list?tags=pyrex');
  });

  it('ignores unexpected stored values', () => {
    localStorage.setItem('patina.lastView', 'gallery');
    expect(getLastView()).toBe('map');
  });
});
