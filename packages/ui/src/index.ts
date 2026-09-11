export {
  AppShell,
  type AppShellProps,
  type ShellChip,
  type ShellNavItem,
} from "./AppShell";
export { Avatar, type AvatarProps, type AvatarSize } from "./Avatar";
export { Badge, type BadgeProps, type BadgeTone } from "./Badge";
export { Breadcrumbs, type BreadcrumbsProps, type Crumb } from "./Breadcrumbs";
export { Button, type ButtonProps } from "./Button";
export { Callout, type CalloutProps, type CalloutTone } from "./Callout";
export { Card, type CardProps } from "./Card";
export { Checkbox, type CheckboxProps } from "./Checkbox";
export { Chip, type ChipProps, type ChipTone } from "./Chip";
export {
  DataTable,
  type DataColumn,
  type DataTableExpansion,
  type DataTableProps,
} from "./DataTable";
export { Dialog, type DialogProps } from "./Dialog";
export { FindingsBand, type FindingsBandProps } from "./FindingsBand";
export {
  HeroSelectRail,
  type HeroSelectRailEntry,
  type HeroSelectRailProps,
} from "./HeroSelectRail";
export {
  InsightCard,
  type InsightCardLabels,
  type InsightCardProps,
} from "./InsightCard";
export {
  ReconstructionMap,
  toSvgPoint,
  type MapRegionShape,
  type ReconstructionDot,
  type ReconstructionMapProps,
} from "./ReconstructionMap";
export {
  IconButton,
  type IconButtonProps,
  type IconButtonSize,
} from "./IconButton";
export { Input, type InputProps, type InputTone } from "./Input";
export { Link, type LinkProps } from "./Link";
export { NavItem, type NavItemProps } from "./NavItem";
export {
  Pagination,
  pageWindow,
  type PaginationLabels,
  type PaginationProps,
} from "./Pagination";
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
export { Quote, type QuoteProps } from "./Quote";
export { Radio, type RadioProps } from "./Radio";
// The relation colour-palette module is deliberately NOT exported, for the
// same reason `tones.ts` is not — see the comment near the bottom of this
// file. `RelationValue`/`RelationBreakdown` below are the only places its
// classes reach a screen (07.1-06.5 Task 2 — `RelationPanel` deleted, no
// consumer left after the effects matrix merged into one table).
export {
  RelationBreakdown,
  type RelationBreakdownProps,
  type RelationBreakdownRow,
} from "./RelationBreakdown";
export { RelationValue, type RelationValueProps } from "./RelationValue";
export type { ReportLayout } from "./reportLayout";
export { SectionHeading, type SectionHeadingProps } from "./SectionHeading";
export { Select, type SelectOption, type SelectProps } from "./Select";
export { StatCell, type StatCellProps, type StatCellTone } from "./StatCell";
export { StatStrip, type StatStripProps } from "./StatStrip";
export { StickyBand, type StickyBandProps } from "./StickyBand";
export { Switch, type SwitchProps } from "./Switch";
export { Tabs, type TabItem, type TabsProps } from "./Tabs";
export {
  ChronologyAxis,
  type AxisLevel,
  type AxisMoment,
  type AxisSide,
  type ChronologyAxisProps,
} from "./ChronologyAxis";
export { Tag, type TagProps } from "./Tag";
export { Textarea, type TextareaProps, type TextareaTone } from "./Textarea";
export { VerdictBand, type VerdictBandProps } from "./VerdictBand";
// `tones.ts` is deliberately NOT exported: a caller that can import the class
// maps is a caller that can pick its own colour, which is the thing
// `.claude/rules/frontend.md` bans. Components take a tone; only they know what
// one looks like. The relation colour-palette module (07.1-06.1 Task 3) is
// withheld for the same reason — `RelationValue`/`RelationBreakdown` are the
// only places its classes reach a screen (07.1-06.5 Task 2).
export {
  ThemeToggle,
  type ThemeName,
  type ThemeToggleLabels,
  type ThemeToggleProps,
} from "./ThemeToggle";
export { Toast, type ToastProps } from "./Toast";
export { Tooltip, type TooltipProps, type TooltipSide } from "./Tooltip";
