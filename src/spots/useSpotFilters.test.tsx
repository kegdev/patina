import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { useSpotFilters } from './useSpotFilters';

function Probe() {
  const f = useSpotFilters();
  const location = useLocation();
  return (
    <>
      <output data-testid="state">{JSON.stringify({ q: f.filter.q, tags: f.filter.tags, type: f.filter.type, sort: f.sort })}</output>
      <output data-testid="url">{location.search}</output>
      <button onClick={() => f.toggleTag('pyrex')}>toggle pyrex</button>
      <button onClick={() => f.setQuery('barn')}>search barn</button>
      <button onClick={() => f.setSort('distance')}>sort distance</button>
      <button onClick={() => f.setType('estate-sale')}>type estate</button>
      <button onClick={() => f.setType(null)}>all types</button>
      <button onClick={f.clear}>clear</button>
    </>
  );
}

const renderAt = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Probe />
    </MemoryRouter>,
  );
const state = () => JSON.parse(screen.getByTestId('state').textContent!);
const url = () => screen.getByTestId('url').textContent;

describe('useSpotFilters', () => {
  it('reads filters from the URL', () => {
    renderAt('/list?q=rusty&tags=Pyrex,books&type=flea-market&sort=name');
    expect(state()).toEqual({ q: 'rusty', tags: ['pyrex', 'books'], type: 'flea-market', sort: 'name' });
  });

  it('reads the rating sort from the URL', () => {
    renderAt('/list?sort=rating');
    expect(state().sort).toBe('rating');
  });

  it('ignores an unknown sort or type', () => {
    renderAt('/list?sort=bogus&type=casino');
    expect(state().sort).toBe('recent');
    expect(state().type).toBeNull();
  });

  it('sets and clears the type', async () => {
    renderAt('/list?q=barn');
    await userEvent.click(screen.getByText('type estate'));
    expect(url()).toBe('?q=barn&type=estate-sale');
    await userEvent.click(screen.getByText('all types'));
    expect(url()).toBe('?q=barn');
    await userEvent.click(screen.getByText('type estate'));
    await userEvent.click(screen.getByText('clear'));
    expect(url()).toBe('');
  });

  it('toggles tags and search in the URL, and clear keeps the sort', async () => {
    renderAt('/');
    await userEvent.click(screen.getByText('toggle pyrex'));
    await userEvent.click(screen.getByText('search barn'));
    await userEvent.click(screen.getByText('sort distance'));
    expect(state()).toEqual({ q: 'barn', tags: ['pyrex'], type: null, sort: 'distance' });
    await userEvent.click(screen.getByText('toggle pyrex'));
    expect(state().tags).toEqual([]);
    await userEvent.click(screen.getByText('clear'));
    expect(url()).toBe('?sort=distance');
  });
});
