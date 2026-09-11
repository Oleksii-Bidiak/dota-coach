import type { Meta, StoryObj } from "@storybook/react-vite";

import { Button } from "./Button";
import { Callout } from "./Callout";

/** A block that says one thing. Two actions would make it a screen. */
const meta = {
  title: "Feedback/Callout",
  component: Callout,
  args: {
    label: "Покриття",
    children:
      "386 із 890 клітинок сітки несуть значення. Порожня клітинка означає, що ефекту не було, а не що дані втрачено.",
  },
} satisfies Meta<typeof Callout>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Neutral: Story = {};

export const Tones: Story = {
  render: () => (
    <div className="flex max-w-[46rem] flex-col gap-3">
      <Callout tone="positive" label="Виміряно">
        Типізований контроль ставить Doom першим із десяти: 174.9 с за 70
        накладань.
      </Callout>
      <Callout tone="attention" label="Увага">
        Рейтинг за всіма секундами міряє чужі аури, а не дії гравця.
      </Callout>
      <Callout tone="negative" label="Дані відсутні">
        PHYSICAL_DAMAGE_PREVENTED оголошено в протоколі й не зустрічається в
        жодному реплеї.
      </Callout>
    </div>
  ),
};

export const WithAction: Story = {
  args: {
    tone: "attention",
    label: "Реплей псується",
    children: "Реплеї живуть менше за 57 днів. Цей матч ще можна забрати.",
    action: <Button variant="primary">Забрати реплей</Button>,
  },
};
