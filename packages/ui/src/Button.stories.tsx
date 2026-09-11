import type { Meta, StoryObj } from "@storybook/react-vite";

import { Button } from "./Button";

/**
 * `primary` is the one action a screen asks for; `secondary` is available but
 * not the point; `quiet` reads as a link and carries no surface.
 */
const meta = {
  title: "Core/Button",
  component: Button,
  args: { children: "Розібрати матч" },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = { args: { variant: "primary" } };
export const Secondary: Story = { args: { variant: "secondary" } };
export const Quiet: Story = {
  args: { variant: "quiet", children: "Скасувати" },
};
export const Disabled: Story = { args: { variant: "primary", disabled: true } };

export const AllVariants: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="primary">Розібрати матч</Button>
      <Button variant="secondary">Оновити дані</Button>
      <Button variant="quiet">Скасувати</Button>
      <Button variant="primary" disabled>
        Недоступно
      </Button>
    </div>
  ),
};
