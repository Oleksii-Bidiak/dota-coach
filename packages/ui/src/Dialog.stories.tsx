import { useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";

import { Button } from "./Button";
import { Dialog } from "./Dialog";

/** Modal, and always closable — `onClose` is required, not a nicety. */
const meta = {
  title: "Feedback/Dialog",
  component: Dialog,
  args: {
    open: true,
    title: "Видалити збережений звіт?",
    children:
      "Звіт зникне разом із його посиланнями на епізоди. Сам матч і реплей лишаються.",
    onClose: () => {},
  },
} satisfies Meta<typeof Dialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Open: Story = {};

export const WithFooter: Story = {
  args: {
    label: "Небезпечна дія",
    footer: (
      <div className="flex justify-end gap-2">
        <Button variant="quiet">Скасувати</Button>
        <Button variant="primary">Видалити</Button>
      </div>
    ),
  },
};

export const Toggled: Story = {
  render: function ToggledStory() {
    const [open, setOpen] = useState(false);
    return (
      <div>
        <Button variant="primary" onClick={() => setOpen(true)}>
          Відкрити діалог
        </Button>
        <Dialog
          open={open}
          title="Забрати реплей зараз?"
          label="Бюджет"
          onClose={() => setOpen(false)}
          footer={
            <div className="flex justify-end gap-2">
              <Button variant="quiet" onClick={() => setOpen(false)}>
                Пізніше
              </Button>
              <Button variant="primary" onClick={() => setOpen(false)}>
                Забрати
              </Button>
            </div>
          }
        >
          Один виклик із денного бюджету. Реплей цього матчу доступний ще 41
          день.
        </Dialog>
      </div>
    );
  },
};
