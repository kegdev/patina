import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Firestore } from 'firebase/firestore';
import type { Spot } from '../services/spotService';
import type { PublicSpace } from '../services/spaceService';
import type { Photo } from '../services/photoService';

const state = vi.hoisted(() => ({
  publicSpace: { status: 'shared', name: 'Saturday finds' } as PublicSpace,
  spots: [] as Spot[],
  photos: [] as Photo[],
}));

vi.mock('../services/spaceService', async (orig) => ({
  ...(await orig<typeof import('../services/spaceService')>()),
  watchPublicSpace: (_db: unknown, _id: string, cb: (s: PublicSpace) => void) => {
    cb(state.publicSpace);
    return () => {};
  },
}));
vi.mock('../spots/useSpots', () => ({
  useSpots: (_db: unknown, spaceId: string | undefined) => ({
    spots: spaceId ? state.spots : [],
    loading: false,
    error: null,
    unsynced: 0,
  }),
}));
vi.mock('../services/photoService', async (orig) => ({
  ...(await orig<typeof import('../services/photoService')>()),
  watchPhotos: (_db: unknown, _s: string, _p: string, cb: (p: Photo[]) => void) => {
    cb(state.photos);
    return () => {};
  },
}));
// The Google map can't load in tests. Render the markers as buttons instead.
vi.mock('../map/MapView', () => ({
  MapView: (props: { markers?: { id: string; label: string }[]; onMarkerClick?: (id: string) => void }) => (
    <div data-testid="map">
      {props.markers?.map((m) => (
        <button key={m.id} onClick={() => props.onMarkerClick?.(m.id)}>
          pin {m.label}
        </button>
      ))}
    </div>
  ),
}));

import { SharedSpace } from './SharedSpace';

const spot = (over: Partial<Spot>): Spot => ({
  id: 'p1',
  name: 'Rustique Relics',
  type: 'antique-shop',
  lat: 32.8,
  lng: -86.6,
  locationSource: 'gps',
  place: null,
  address: '706 2nd Ave N, Clanton, AL',
  notes: 'Pyrex and a bittersweet glass',
  tags: ['pyrex'],
  rating: 4,
  saleDate: null,
  photoCount: 1,
  coverThumb: null,
  createdBy: 'u',
  createdAt: null,
  updatedAt: null,
  ...over,
});

const renderAt = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/shared/:spaceId/*" element={<SharedSpace db={{} as Firestore} />} />
      </Routes>
    </MemoryRouter>,
  );

const editingControls = /add spot|^edit$|add photos|add caption|edit caption|^delete|save this spot/i;

beforeEach(() => {
  state.publicSpace = { status: 'shared', name: 'Saturday finds' };
  state.spots = [spot({}), spot({ id: 'p2', name: 'Skyland Antique Mall', type: 'antique-mall', rating: 5, tags: [] })];
  state.photos = [
    { id: 'ph1', dataUrl: 'data:image/jpeg;base64,AAAA', caption: 'Booth', width: 10, height: 10, createdBy: 'u', createdAt: null },
  ];
});

describe('a shared space', () => {
  it('shows the map with the space name and a view-only note, and no way to add spots', async () => {
    renderAt('/shared/s1');
    expect(screen.getByText('Saturday finds')).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent('View only');
    expect(screen.getByRole('button', { name: 'pin Rustique Relics' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: editingControls })).toBeNull();
    expect(screen.queryByRole('button', { name: editingControls })).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'pin Rustique Relics' }));
    expect(screen.getByRole('link', { name: 'View details' })).toHaveAttribute('href', '/shared/s1/spots/p1');
  });

  it('lists spots with filters and sorting, and no Add spot', async () => {
    renderAt('/shared/s1/list?sort=rating');
    expect(screen.getByRole('combobox', { name: 'Sort' })).toHaveValue('rating');
    expect(screen.getByRole('combobox', { name: 'Type' })).toBeInTheDocument();
    const names = screen.getAllByRole('link').map((a) => a.textContent ?? '');
    expect(names.findIndex((n) => n.includes('Skyland'))).toBeLessThan(names.findIndex((n) => n.includes('Rustique')));
    expect(screen.queryByRole('link', { name: editingControls })).toBeNull();
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Type' }), 'antique-mall');
    expect(screen.queryByText('Rustique Relics')).toBeNull();
  });

  it('shows every detail of a spot, including notes and photos, read-only', async () => {
    renderAt('/shared/s1/spots/p1');
    expect(screen.getByRole('heading', { name: 'Rustique Relics' })).toBeInTheDocument();
    expect(screen.getByText('Pyrex and a bittersweet glass')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'pyrex' })).toHaveAttribute('href', '/shared/s1/list?tags=pyrex');
    expect(screen.getByRole('link', { name: /google maps/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: editingControls })).toBeNull();
    expect(screen.queryByRole('button', { name: editingControls })).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Open photo: Booth' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Booth');
    expect(screen.queryByRole('button', { name: editingControls })).toBeNull();
  });

  it('explains when a link is not shared, without showing any spots', () => {
    state.publicSpace = { status: 'unavailable' };
    renderAt('/shared/s1');
    expect(screen.getByText(/isn’t shared, or its owner turned sharing off/)).toBeInTheDocument();
    expect(screen.queryByTestId('map')).toBeNull();
  });
});
