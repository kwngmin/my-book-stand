import { Logo } from "./Logo";
import { SPLASH_SCRIPT } from "./entry";
import styles from "./splash.module.css";

/** 새로 들어왔을 때의 로고 화면. 낭독기에는 알리지 않고, 그 아래의 화면을 바로 읽게 둔다 */
export function Splash() {
  return (
    <>
      <div className={styles.splash} aria-hidden data-splash-screen>
        <Logo className="h-auto text-[28px]" />
      </div>
      <script dangerouslySetInnerHTML={{ __html: SPLASH_SCRIPT }} />
    </>
  );
}
