/** The map pin with a keyhole, plus the "Patina" wordmark. Both take the surrounding text color. */
const PIN_PATH =
  'M32 11c-8.3 0-15 6.5-15 14.5C17 36 32 53 32 53s15-17 15-27.5C47 17.5 40.3 11 32 11z' +
  'M29.3 29.9A5.6 5.6 0 1 1 34.7 29.9L36.2 38.2Q36.3 39 35.5 39L28.5 39Q27.7 39 27.8 38.2Z';

export function Logo() {
  return (
    <span className="logo">
      <svg className="logo-pin" viewBox="15 9 34 46" aria-hidden="true" focusable="false">
        <path fill="currentColor" fillRule="evenodd" d={PIN_PATH} />
      </svg>
      <span className="logo-word">Patina</span>
    </span>
  );
}
