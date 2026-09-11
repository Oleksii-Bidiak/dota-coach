import type { Meta, StoryObj } from "@storybook/react-vite";

import { Button } from "./Button";
import { Tooltip } from "./Tooltip";

/**
 * The tip describes its child through `aria-describedby` — so it is extra,
 * never the only place a control is explained.
 */
const meta = {
  title: "Feedback/Tooltip",
  component: Tooltip,
  args: {
    label: "Прапорці stun / silence / motion самої Valve",
    children: <Button>Типізований контроль</Button>,
  },
} satisfies Meta<typeof Tooltip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Top: Story = {};

export const Sides: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-6 p-10">
      <Tooltip label="Зверху" side="top">
        <Button>top</Button>
      </Tooltip>
      <Tooltip label="Знизу" side="bottom">
        <Button>bottom</Button>
      </Tooltip>
      <Tooltip label="Ліворуч" side="left">
        <Button>left</Button>
      </Tooltip>
      <Tooltip label="Праворуч" side="right">
        <Button>right</Button>
      </Tooltip>
    </div>
  ),
};
