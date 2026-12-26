/**
 * 휴대폰에서 화면을 다 쓰는 창(DialogContent 의 className). 카메라와 홈 막대를 비켜난다.
 * 자판이 올라오는 창은 가리지 않는 자리를 --view-* 로 알려 준다.
 */
export const phoneFullScreen = [
  "phone:top-(--view-top,0px) phone:left-0 phone:h-(--view-height,100dvh) phone:max-h-none phone:max-w-none",
  "phone:translate-x-0 phone:translate-y-0 phone:gap-3 phone:rounded-none phone:ring-0",
  "phone:pt-[max(1rem,env(safe-area-inset-top))] phone:pb-[max(0.75rem,var(--view-bottom,env(safe-area-inset-bottom)))]",
  "phone:pr-[max(1rem,env(safe-area-inset-right))] phone:pl-[max(1rem,env(safe-area-inset-left))]",
  "phone:*:data-[slot=dialog-close]:top-[max(0.5rem,env(safe-area-inset-top))]",
  "phone:*:data-[slot=dialog-close]:right-[max(0.5rem,env(safe-area-inset-right))]",
  "phone:*:data-[slot=dialog-close]:size-10",
  "phone:data-open:slide-in-from-bottom-6 phone:data-open:zoom-in-100",
  "phone:data-closed:slide-out-to-bottom-6 phone:data-closed:zoom-out-100",
];
