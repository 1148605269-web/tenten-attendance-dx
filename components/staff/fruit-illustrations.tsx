export function OrchardFruitCluster({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 140"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path d="M26 117c28-18 57-18 86 0 25-16 51-18 78-4" fill="none" stroke="#b8d48c" strokeWidth="5" strokeLinecap="round" />
      <circle cx="55" cy="77" r="30" fill="#ff9f2f" />
      <path d="M55 46c2-15 13-25 29-25-3 16-13 24-29 25Z" fill="#58a65c" />
      <path d="M56 47c-2-12-10-20-22-23" fill="none" stroke="#427a42" strokeWidth="5" strokeLinecap="round" />
      <path d="M125 101c-24-3-38-21-34-44 3-16 14-27 29-31 3-13 12-20 27-21-2 11-7 19-17 23 18 7 28 23 25 41-4 23-18 35-30 32Z" fill="#bddc5b" />
      <path d="M121 26c-3-11-11-18-23-21" fill="none" stroke="#4b8243" strokeWidth="5" strokeLinecap="round" />
      <g fill="#7652a8">
        <circle cx="179" cy="58" r="11" />
        <circle cx="196" cy="63" r="11" />
        <circle cx="171" cy="75" r="11" />
        <circle cx="188" cy="80" r="11" />
        <circle cx="181" cy="97" r="11" />
      </g>
      <path d="M181 48c-1-13 5-23 17-30" fill="none" stroke="#4b8243" strokeWidth="5" strokeLinecap="round" />
      <path d="M195 25c10-6 18-5 25 3-10 6-18 5-25-3Z" fill="#64a956" />
    </svg>
  );
}

export function FruitConfetti({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true" focusable="false">
      <circle cx="29" cy="34" r="13" fill="#ff9f2f" />
      <path d="M28 20c3-7 8-10 15-9-2 7-7 10-15 9Z" fill="#56a65a" />
      <path d="M78 29c14 6 21 17 16 30-4 12-17 19-31 15-14-5-20-18-15-30 5-13 16-19 30-15Z" fill="#ef5c6c" />
      <path d="M63 30c7-8 16-10 26-6-7 8-16 10-26 6Z" fill="#58a65c" />
      <circle cx="23" cy="87" r="5" fill="#7652a8" />
      <circle cx="35" cy="91" r="5" fill="#7652a8" />
      <circle cx="29" cy="102" r="5" fill="#7652a8" />
      <path d="M83 86c11-2 20 3 23 14-11 2-20-3-23-14Z" fill="#bddc5b" />
    </svg>
  );
}
