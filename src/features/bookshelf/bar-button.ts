/** 책장 위의 줄에 서는 화면 이름. 왼쪽 끝을 로고(16px)에 맞춘다 */
export const barTitle = "bar-title min-w-0 truncate pl-[12px]";

/**
 * 책장과 내 서재의 맨 위 줄 오른쪽 끝에 서는 아이콘 버튼. 아이콘의 오른쪽 끝이 화면 끝에서 16px 이다.
 * 그림 안의 여백(3px) 때문에 선이 안으로 들어가 보이므로, 넓은 화면에서는 그만큼 옮겨 콘텐츠의 끝과 맞춘다
 */
export const barButton =
  "touch-bar left-[3px] phone:left-0 grid size-(--icon-button) shrink-0 place-items-center rounded-full state-circle focus-inset touch-manipulation text-muted-foreground hover:text-foreground";
