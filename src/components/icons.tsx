/** Material Symbols Rounded 중 쓰는 것만 옮겼다. 글꼴은 받지 않는다. 굵기와 목록은 scripts/build-icons.mjs 에서 정한다 */
import type { SVGProps } from "react";
import * as paths from "./icon-paths";

interface Shape {
  outline: string;
  filled?: string;
}

export type IconProps = Omit<SVGProps<SVGSVGElement>, "children"> & {
  /** 고른 것은 채운 모양으로 그린다(채운 모양이 있는 아이콘만) */
  filled?: boolean;
};
/** 밝은 배경에도 놓이는 아이콘 */
type TwoGroundIconProps = IconProps & {
  /** 아이콘 바로 뒤의 배경이 밝은지. 밝으면 굵게, 어두우면 얇게 그린다. 크기는 같다 */
  onLight?: boolean;
};

function draw({ outline, filled: fill }: Shape, { filled, ...props }: IconProps) {
  return (
    <svg viewBox="0 -960 960 960" width="24" height="24" fill="currentColor" aria-hidden {...props}>
      <path d={(filled && fill) || outline} />
    </svg>
  );
}

const symbol = ({ dark }: { dark: Shape }) =>
  function Symbol(props: IconProps) {
    return draw(dark, props);
  };

const twoGrounds = ({ dark, light }: { dark: Shape; light: Shape }) =>
  function Symbol({ onLight, ...props }: TwoGroundIconProps) {
    return draw(onLight ? light : dark, props);
  };

export const AccountIcon = symbol(paths.account_circle);
/** 책 추가. 이웃 책장을 더하는 것(AddIcon)과 모양이 다르다 */
export const AddBookIcon = twoGrounds(paths.add_2);
export const AddIcon = twoGrounds(paths.add);
export const AwardIcon = twoGrounds(paths.editor_choice);
export const BackIcon = symbol(paths.arrow_back);
export const BookmarkIcon = symbol(paths.bookmark);
export const CheckIcon = symbol(paths.check);
export const CloseIcon = symbol(paths.close);
export const ContactIcon = symbol(paths.chat);
export const CopyIcon = symbol(paths.content_copy);
export const DeleteIcon = symbol(paths.delete_);
export const DragIcon = symbol(paths.menu);
export const EditIcon = symbol(paths.edit);
export const ExportIcon = symbol(paths.download);
export const FriendsIcon = twoGrounds(paths.explore);
export const HomeIcon = twoGrounds(paths.newsstand);
export const LanguageIcon = symbol(paths.language);
export const LibraryIcon = twoGrounds(paths.shelves);
export const ListIcon = symbol(paths.tune);
export const LoginIcon = symbol(paths.login);
export const LogoutIcon = symbol(paths.logout);
export const NewerIcon = symbol(paths.keyboard_arrow_up);
export const NextIcon = symbol(paths.chevron_right);
export const OlderIcon = symbol(paths.keyboard_arrow_down);
export const OpenIcon = symbol(paths.open_in_new);
export const PreviousIcon = symbol(paths.chevron_left);
export const ProgressIcon = twoGrounds(paths.progress_activity);
export const SearchIcon = symbol(paths.search);
export const ShareIcon = symbol(paths.ios_share);
export const SortIcon = symbol(paths.list_arrow);
export const StarIcon = symbol(paths.star);
export const SupportIcon = symbol(paths.support_agent);
