/** 화면 모드. 고르지 않으면 다크다. system 은 기기의 설정을 따른다 */
export const COLOR_MODES = ["system", "dark", "light"] as const;
export type ColorMode = (typeof COLOR_MODES)[number];
export const DEFAULT_MODE: ColorMode = "dark";

/** 고른 화면 모드를 기억하는 쿠키. 이 기기에만 남는다 */
export const MODE_COOKIE = "theme";
export const MODE_MAX_AGE = 60 * 60 * 24 * 365;

export const isColorMode = (value: unknown): value is ColorMode => COLOR_MODES.some((mode) => mode === value);

/** 브라우저 막대의 색. globals.css 의 --background 와 같다 */
const BAR_COLORS = { dark: "#171411", light: "#f5f4f2" } as const;

/** 기기가 device 일 때 막대에 칠할 색 */
export const barColor = (mode: ColorMode, device: "dark" | "light") =>
  BAR_COLORS[mode === "system" ? device : mode];
export const schemeOf = (mode: ColorMode) => (mode === "system" ? "light dark" : mode);

/** 지금 화면의 모드. 서버가 html 에 적어 둔 것이다 */
export const currentMode = (): ColorMode => {
  const mode = document.documentElement.dataset.theme;
  return isColorMode(mode) ? mode : DEFAULT_MODE;
};

const savedMode = (): ColorMode => {
  const mode = new RegExp(`(?:^|; )${MODE_COOKIE}=([^;]*)`).exec(document.cookie)?.[1];
  return isColorMode(mode) ? mode : DEFAULT_MODE;
};

/**
 * 색의 전환을 끈 채로 바꾸고 그 자리에서 새 색을 다 정한다. 버튼마다 다른 전환 시간으로 따로 물들지 않는다.
 * 전환을 되살릴 때는 이미 새 색이므로 아무것도 움직이지 않는다
 */
export function swapAtOnce(change?: () => void) {
  const root = document.documentElement;
  root.toggleAttribute("data-swapping", true);
  change?.();
  void getComputedStyle(document.body).color;
  root.removeAttribute("data-swapping");
}

export function applyMode(mode: ColorMode) {
  if (mode === currentMode()) return;
  swapAtOnce(() => {
    document.documentElement.dataset.theme = mode;
  });
  for (const device of ["dark", "light"] as const)
    document
      .querySelector(`meta[name="theme-color"][media*="${device}"]`)
      ?.setAttribute("content", barColor(mode, device));
  document.querySelector('meta[name="color-scheme"]')?.setAttribute("content", schemeOf(mode));
}

/** 다른 탭에서 바꾼 뒤 뒤로 와서, 얼려 둔 화면이 되살아났을 때 */
export const applySavedMode = () => applyMode(savedMode());

/**
 * 곧바로 쿠키에 적어 바로 새로고침해도 남는다. 브라우저가 스스로 만든 쿠키는 Safari 가 이레 만에 지우므로
 * 서버에도 같은 쿠키를 만들어 달라고 한다. 연결이 끊겨 실패해도 이 기기에는 이미 적혔다
 */
export function saveMode(mode: ColorMode) {
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${MODE_COOKIE}=${mode}; path=/; max-age=${MODE_MAX_AGE}; samesite=lax${secure}`;
  void fetch("/api/theme", { method: "POST", body: mode, keepalive: true }).catch(() => {});
}
