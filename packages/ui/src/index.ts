export {
  AppShell,
  type AppShellProps,
  type ShellChip,
  type ShellNavItem,
} from "./AppShell";
export { Badge, type BadgeProps, type BadgeTone } from "./Badge";
export { Button, type ButtonProps } from "./Button";
export { Callout, type CalloutProps, type CalloutTone } from "./Callout";
export { Card, type CardProps } from "./Card";
export { Chip, type ChipProps, type ChipTone } from "./Chip";
export {
  FreezeFrameMap,
  toSvgPoint,
  type FrameDot,
  type FreezeFrameMapProps,
} from "./FreezeFrameMap";
export { Input, type InputProps, type InputTone } from "./Input";
export {
  ProgressBar,
  type ProgressBarProps,
  type ProgressBarTone,
} from "./ProgressBar";
export {
  QuizQuestionCard,
  type QuizChoice,
  type QuizQuestionCardProps,
  type QuizQuestionLabels,
} from "./QuizQuestionCard";
export { SectionHeading, type SectionHeadingProps } from "./SectionHeading";
export { StatCell, type StatCellProps, type StatCellTone } from "./StatCell";
// `tones.ts` is deliberately NOT exported: a caller that can import the class
// maps is a caller that can pick its own colour, which is the thing
// `.claude/rules/frontend.md` bans. Components take a tone; only they know what
// one looks like.
export {
  ThemeToggle,
  type ThemeName,
  type ThemeToggleLabels,
  type ThemeToggleProps,
} from "./ThemeToggle";
