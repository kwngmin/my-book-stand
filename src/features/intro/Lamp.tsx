import styles from "./lamp.module.css";

/** 책 위에 단 놋쇠 등. 첫 장면과 마지막 장면을 같은 등이 비춘다 */
export function Lamp({ className }: { className?: string }) {
  return (
    <svg className={`${styles.lamp} ${className ?? ""}`} viewBox="0 0 200 48" aria-hidden>
      <defs>
        <linearGradient id="lamp-tube" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8a6129" />
          <stop offset=".22" stopColor="#f6d892" />
          <stop offset=".48" stopColor="#c08f3f" />
          <stop offset="1" stopColor="#5b3c17" />
        </linearGradient>
        <linearGradient id="lamp-arm" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6a4a1f" />
          <stop offset=".4" stopColor="#d9b066" />
          <stop offset="1" stopColor="#5b3c17" />
        </linearGradient>
      </defs>
      <rect x="82" y="0" width="36" height="9" rx="4.5" fill="url(#lamp-tube)" />
      <path d="M94 8h4v16h-4zM102 8h4v16h-4z" fill="url(#lamp-arm)" />
      <rect x="14" y="20" width="172" height="17" rx="8.5" fill="url(#lamp-tube)" />
      <rect x="8" y="22" width="9" height="13" rx="3" fill="#6d4a20" />
      <rect x="183" y="22" width="9" height="13" rx="3" fill="#6d4a20" />
      <rect x="26" y="35.4" width="148" height="4.6" rx="2.3" fill="#fff6dc" />
    </svg>
  );
}
