import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Photo } from '../services/photoService';
import { PhotoViewer } from './PhotoViewer';

const photo = (id: string, caption = ''): Photo => ({
  id,
  dataUrl: 'data:image/jpeg;base64,AAAA',
  caption,
  width: 10,
  height: 10,
  createdBy: 'u',
  createdAt: null,
});

const photos = [photo('a', 'First'), photo('b'), photo('c', 'Third')];

function setup(index = 0) {
  const handlers = { onIndex: vi.fn(), onClose: vi.fn(), onDelete: vi.fn(), onCaption: vi.fn() };
  render(<PhotoViewer photos={photos} index={index} {...handlers} />);
  return handlers;
}

describe('PhotoViewer', () => {
  it('shows the position and caption, and hides Previous on the first photo', () => {
    setup(0);
    expect(screen.getByText('1 / 3')).toBeInTheDocument();
    expect(screen.getByText('First')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Previous photo' })).toBeNull();
  });

  it('moves with the buttons and the arrow keys, and closes with Escape', async () => {
    const h = setup(1);
    await userEvent.click(screen.getByRole('button', { name: 'Next photo' }));
    expect(h.onIndex).toHaveBeenLastCalledWith(2);
    await userEvent.keyboard('{ArrowLeft}');
    expect(h.onIndex).toHaveBeenLastCalledWith(0);
    await userEvent.keyboard('{Escape}');
    expect(h.onClose).toHaveBeenCalled();
  });

  it('adds a caption', async () => {
    const h = setup(1);
    await userEvent.click(screen.getByRole('button', { name: 'Add caption' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Caption' }), 'Blue Pyrex bowl{Enter}');
    expect(h.onCaption).toHaveBeenCalledWith(photos[1], 'Blue Pyrex bowl');
  });

  it('asks the parent to delete the current photo', async () => {
    const h = setup(2);
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(h.onDelete).toHaveBeenCalledWith(photos[2]);
  });
});
