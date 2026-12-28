/** Material Symbols Rounded 중 쓰는 것만 옮겼다. 글꼴은 받지 않는다. 굵기와 목록은 scripts/build-icons.mjs 에서 정한다 */
import type { SVGProps } from "react";
import * as paths from "./icon-paths";

interface Shape {
  outline: string;
  filled?: string;
}

/** 아이콘 바로 뒤의 바탕. 화면과 같은 밝기, 글자색으로 칠해 화면과 반대인 것, 두 테마에서 모두 밝은 금박 */
type Ground = "page" | "inverse" | "foil";

export type IconProps = Omit<SVGProps<SVGSVGElement>, "children"> & {
  /** 고른 것은 채운 모양으로 그린다(채운 모양이 있는 아이콘만) */
  filled?: boolean;
  ground?: Ground;
};

/**
 * 어두운 바탕에는 얇은 도형, 밝은 바탕에는 굵은 도형. 크기는 같다.
 * 테마는 CSS 가 정하므로(globals.css 의 light) 둘 다 그려 두고 하나만 보인다
 */
const shown: Record<Ground, { dark: string; light: string }> = {
  page: { dark: "light:hidden", light: "hidden light:inline" },
  inverse: { dark: "hidden light:inline", light: "light:hidden" },
  foil: { dark: "", light: "inline" },
};

const symbol = (shapes: { dark: Shape; light: Shape }) =>
  function Symbol({ filled, ground = "page", ...props }: IconProps) {
    const pathOf = ({ outline, filled: fill }: Shape) => (filled && fill) || outline;
    const [dark, light] = [pathOf(shapes.dark), pathOf(shapes.light)];
    return (
      <svg viewBox="0 -960 960 960" width="24" height="24" fill="currentColor" aria-hidden {...props}>
        {dark === light ? (
          <path d={dark} />
        ) : (
          <>
            {ground !== "foil" && <path className={shown[ground].dark} d={dark} />}
            <path className={shown[ground].light} d={light} />
          </>
        )}
      </svg>
    );
  };

export const AccountIcon = symbol(paths.account_circle);
export const AddBookIcon = symbol(paths.add_2);
export const AwardIcon = symbol(paths.award_star);
export const BackIcon = symbol(paths.arrow_back);
export const BookmarkIcon = symbol(paths.bookmark);
export const CheckIcon = symbol(paths.check);
export const ClearIcon = symbol(paths.cancel);
export const ColorModeIcon = symbol(paths.contrast);
export const CloseIcon = symbol(paths.close);
export const ContactIcon = symbol(paths.chat);
export const DeleteIcon = symbol(paths.delete_);
export const DragIcon = symbol(paths.menu);
export const DropDownIcon = symbol(paths.arrow_drop_down);
export const ExportIcon = symbol(paths.download);
export const GroupIcon = symbol(paths.group);
export const HomeIcon = symbol(paths.newsstand);
export const LanguageIcon = symbol(paths.language);
export const LibraryIcon = symbol(paths.shelves);
export const ListIcon = symbol(paths.tune);
export const LoginIcon = symbol(paths.login);
export const LogoutIcon = symbol(paths.logout);
export const NewerIcon = symbol(paths.keyboard_arrow_up);
export const NextIcon = symbol(paths.chevron_right);
export const OlderIcon = symbol(paths.keyboard_arrow_down);
export const PreviousIcon = symbol(paths.chevron_left);
export const SearchIcon = symbol(paths.search);
export const SortIcon = symbol(paths.list_arrow);
/** 늘 채워 그려 굵게 할 선이 없다. 목록 창에 오백 개가 놓이므로 도형을 하나만 둔다 */
export const StarIcon = symbol({ dark: paths.star.dark, light: paths.star.dark });
export const SupportIcon = symbol(paths.support_agent);
