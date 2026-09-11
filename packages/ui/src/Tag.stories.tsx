import { useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";

import { Tag } from "./Tag";

/**
 * A filter that is either applied or not. `onRemove` and `removeLabel` travel
 * together — the type refuses a remove button with no name for it.
 */
const meta = {
  title: "Core/Tag",
  component: Tag,
  args: { children: "stun" },
} satisfies Meta<typeof Tag>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Active: Story = { args: { active: true } };

export const Removable: Story = {
  render: function RemovableStory() {
    const [tags, setTags] = useState(["stun", "silence", "motion"]);
    return (
      <div className="flex flex-wrap items-center gap-2">
        {tags.map((tag) => (
          <Tag
            key={tag}
            active
            onRemove={() =>
              setTags((rest) => rest.filter((one) => one !== tag))
            }
            removeLabel={"Прибрати фільтр " + tag}
          >
            {tag}
          </Tag>
        ))}
        {tags.length === 0 && (
          <span className="text-copy-2xs text-dim">Фільтрів немає</span>
        )}
      </div>
    );
  },
};
