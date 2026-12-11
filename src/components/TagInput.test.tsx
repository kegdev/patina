import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { TagInput } from './TagInput';

function Harness({ initial = [] as string[] }) {
  const [tags, setTags] = useState(initial);
  return (
    <form onSubmit={(e) => { e.preventDefault(); throw new Error('form submitted'); }}>
      <TagInput value={tags} onChange={setTags} known={[{ tag: 'pyrex', count: 3 }, { tag: 'books', count: 1 }]} />
      <output data-testid="tags">{tags.join('|')}</output>
    </form>
  );
}

const tags = () => screen.getByTestId('tags').textContent;

describe('TagInput', () => {
  it('adds a normalized tag on Enter without submitting the form', async () => {
    render(<Harness />);
    await userEvent.type(screen.getByRole('textbox'), '  Mid Century {Enter}');
    expect(tags()).toBe('mid century');
    expect(screen.getByRole('textbox')).toHaveValue('');
  });

  it('adds tags when a comma is typed', async () => {
    render(<Harness />);
    await userEvent.type(screen.getByRole('textbox'), 'vinyl,silver,');
    expect(tags()).toBe('vinyl|silver');
  });

  it('removes the last tag with Backspace on an empty input, and a tag with its ×', async () => {
    render(<Harness initial={['a', 'b', 'c']} />);
    await userEvent.type(screen.getByRole('textbox'), '{Backspace}');
    expect(tags()).toBe('a|b');
    await userEvent.click(screen.getByRole('button', { name: 'Remove tag a' }));
    expect(tags()).toBe('b');
  });

  it('adds a suggestion and hides it once added', async () => {
    render(<Harness />);
    await userEvent.type(screen.getByRole('textbox'), 'py');
    await userEvent.click(screen.getByRole('button', { name: '+ pyrex' }));
    expect(tags()).toBe('pyrex');
    expect(screen.queryByRole('button', { name: '+ pyrex' })).toBeNull();
  });

  it('commits half-typed text on blur', async () => {
    render(<Harness />);
    await userEvent.type(screen.getByRole('textbox'), 'lamps');
    await userEvent.tab();
    expect(tags()).toBe('lamps');
  });
});
