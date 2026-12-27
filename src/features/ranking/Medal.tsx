/** 어두운 테, 밝은 테, 판, 안쪽 선과 숫자의 차례로 겹친다. 어두운 테는 밝은 표지에서, 밝은 테는 어두운 표지에서 또렷하다 */
const METALS = [
  { rim: "#fff0b8", face: "#e6b32e", line: "#5c3d00" }, // 금
  { rim: "#ffffff", face: "#b9c0c9", line: "#343b45" }, // 은
  { rim: "#ffdcbf", face: "#c67a42", line: "#451f07" }, // 동
];
const NUMBERS = [
  "M17 22.5 20.5 20v12",
  "M16.6 22.8a3.5 3.5 0 1 1 6.2 2.6L16.6 32h7",
  "M16.8 20.4h6.2l-3.5 4.3a3.7 3.7 0 1 1-3.3 5.6",
];

/** 1 · 2 · 3위 표지의 오른쪽 위 귀퉁이에 거는 메달. 순위는 옆에 글로도 있다 */
export function Medal({ rank, className }: { rank: number; className?: string }) {
  const metal = METALS[rank - 1];
  if (!metal) return null;
  return (
    <svg viewBox="0 0 40 44" aria-hidden data-medal={rank} className={className}>
      {/* 리본 */}
      <g stroke="#171411" strokeWidth="1.5" strokeLinejoin="round">
        <path d="M9 1h9l5 13-8 3z" fill="#c8553d" />
        <path d="M31 1h-9l-5 13 8 3z" fill="#e2725a" />
      </g>
      <circle cx="20" cy="26" r="16.5" fill="#171411" />
      <circle cx="20" cy="26" r="15" fill={metal.rim} />
      <circle cx="20" cy="26" r="13" fill={metal.face} />
      <circle cx="20" cy="26" r="10.7" fill="none" stroke={metal.line} strokeOpacity="0.45" />
      <path
        d={NUMBERS[rank - 1]}
        fill="none"
        stroke={metal.line}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
