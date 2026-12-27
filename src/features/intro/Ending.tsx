import { cn } from "@/lib/utils";
import type { ReactNode } from "react";
import hero from "./hero.module.css";
import { Lamp } from "./Lamp";
import { TitleText } from "./TitleText";

/** 마지막 장면. 첫 장면과 같은 방, 같은 등 아래에 첫 책의 자리만 비어 있다 */
export function Ending({ children }: { children: ReactNode }) {
  return (
    <section className={cn(hero.hero, hero.ending)}>
      <h2 className={hero.words}>
        <TitleText k="intro.end" />
      </h2>
      <div className={hero.shelf}>
        <div className={hero.stage}>
          <div className={hero.wall} />
          <div className={hero.beam} />
          <div className={hero.slot} />
          <Lamp className={hero.lamp} />
        </div>
      </div>
      <div className={hero.counter}>
        <div className={hero.start}>{children}</div>
      </div>
    </section>
  );
}
