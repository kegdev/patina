import { useState, type KeyboardEvent } from 'react';
import { MAX_TAG_LENGTH, addTags, suggestTags, type TagCount } from '../spots/filters';

interface Props {
  value: string[];
  onChange: (tags: string[]) => void;
  /** Tags already used in the space, for suggestions. */
  known: TagCount[];
  id?: string;
}

export function TagInput({ value, onChange, known, id }: Props) {
  const [text, setText] = useState('');
  const suggestions = suggestTags(known, text, value);

  function commit(raw: string) {
    if (raw.trim()) onChange(addTags(value, raw));
    setText('');
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      // Enter would otherwise submit the spot form.
      e.preventDefault();
      commit(text);
    } else if (e.key === 'Backspace' && text === '' && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  }

  return (
    <div className="stack tag-input">
      {value.length > 0 && (
        <ul className="chips" aria-label="Tags on this spot">
          {value.map((t) => (
            <li key={t}>
              <span className="chip">
                {t}
                <button type="button" className="chip-x" aria-label={`Remove tag ${t}`} onClick={() => onChange(value.filter((v) => v !== t))}>
                  ×
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <input
        id={id}
        value={text}
        onChange={(e) => {
          // A pasted or typed comma adds the tags before it.
          const v = e.target.value;
          if (v.includes(',')) {
            const last = v.slice(v.lastIndexOf(',') + 1);
            onChange(addTags(value, v.slice(0, v.lastIndexOf(','))));
            setText(last);
          } else {
            setText(v);
          }
        }}
        onKeyDown={onKeyDown}
        onBlur={() => commit(text)}
        maxLength={MAX_TAG_LENGTH}
        placeholder="pyrex, mid century, books"
        autoCapitalize="none"
        enterKeyHint="done"
      />
      {suggestions.length > 0 && (
        <div className="chips" aria-label="Suggested tags">
          {suggestions.map((t) => (
            <button
              key={t}
              type="button"
              className="chip chip-suggest"
              // Use mousedown so the input's blur does not commit the half-typed text first.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange(addTags(value, t));
                setText('');
              }}
            >
              + {t}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
