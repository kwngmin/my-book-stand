/**
 * 1 · 2 · 3위의 비스듬히 선 책. 책등과 앞표지가 만나는 모서리가 보는 사람에게 가장 가깝고, 두 면은 거기서 뒤로 물러난다.
 * 값은 모두 책의 높이에 대한 비율이다. 책마다 두께가 달라도 화면에 보이는 폭이 STAND_WIDTH 로 같게 앞표지의 폭을 정한다.
 */

// 각도와 원근, 크기는 오너가 준 본보기 그림의 모서리 자리에서 거꾸로 구했다
/** 앞표지를 돌린 각도 */
export const TURN = 40.5;
/** 눈까지의 거리 */
export const EYE = 2.5;
/** 책이 차지하는 폭. 보통 두께의 책은 앞표지가 2:3 쯤 된다 */
export const STAND_WIDTH = 0.541;
/** 얇은 책도 책등이 보이고, 두꺼운 책도 앞표지가 좁아지지 않게 한다 */
const MIN_THICKNESS = 0.08;
const MAX_THICKNESS = 0.19;

const [SIN, COS] = [Math.sin((TURN * Math.PI) / 180), Math.cos((TURN * Math.PI) / 180)];
const MIDDLE = STAND_WIDTH / 2;

export interface StandingBook {
  /** 책등의 폭 */
  thickness: number;
  /** 두 면이 만나는 모서리의 자리(왼쪽에서부터) */
  edge: number;
  /** 앞표지의 폭 */
  cover: number;
  /** 화면에 보이는 앞표지 오른쪽 위 귀퉁이의 높이(위에서부터). 가로는 STAND_WIDTH 다 */
  cornerY: number;
}

export function standBook({
  thicknessMm,
  heightMm,
}: {
  thicknessMm: number;
  heightMm: number;
}): StandingBook {
  const thickness = Math.min(MAX_THICKNESS, Math.max(MIN_THICKNESS, thicknessMm / heightMm));
  // 멀어진 끝은 가운데 쪽으로 (EYE / (EYE + 물러난 거리))배 다가온다. 왼쪽 끝이 0, 오른쪽 끝이 STAND_WIDTH 에 오게 푼다
  const reach = (MIDDLE * (EYE + thickness * COS)) / EYE - thickness * SIN;
  const cover = (EYE * (MIDDLE + reach)) / (EYE * COS - MIDDLE * SIN);
  return {
    thickness,
    edge: MIDDLE - reach,
    cover,
    cornerY: 0.5 * (1 - EYE / (EYE + cover * SIN)),
  };
}

/**
 * 표지 그림으로 칸(가로 ÷ 세로가 frame)을 가득 채워도 되는지. 채우면 넘치는 쪽이 잘리므로,
 * 정사각형이나 가로로 긴 책처럼 많이 잘리는 것은 그림을 다 보이고 남는 자리를 흐린 그림으로 메운다
 */
export function fillsFrame({ widthMm, heightMm }: { widthMm: number; heightMm: number }, frame: number) {
  const ratio = widthMm / heightMm;
  return Math.min(ratio / frame, frame / ratio) >= 0.84;
}
