import type { Decorator, Preview } from "@storybook/react-vite";

/**
 * Every story renders on the app's own ground.
 *
 * `dc-grain` is the void plus its noise — the one surface the design language
 * says the app background wears and a panel never does. Painting it here means
 * a component that forgets its own background is visibly wrong in its story
 * rather than accidentally correct against Storybook's white.
 *
 * The theme is a global rather than a per-story arg because it is a property
 * of the page, not of the component: `[data-theme="light"]` re-points the
 * tokens for everything inside it at once, which is the whole design of
 * `theme.css`. The light theme is PORTED and unswitched in the app — this is
 * the only place it can currently be looked at.
 */
const withSurface: Decorator = (Story, context) => {
  const theme = context.globals.theme === "light" ? "light" : "dark";
  return (
    <div
      data-theme={theme === "light" ? "light" : undefined}
      className="dc-grain text-body min-h-[8rem] p-6"
    >
      <Story />
    </div>
  );
};

const preview: Preview = {
  decorators: [withSurface],
  parameters: {
    // Storybook's own backgrounds addon would paint UNDER the decorator and
    // show through nothing, while offering a control that changes a colour
    // this design system does not own. The theme global below is the real one.
    backgrounds: { disable: true },
    controls: { expanded: true },
  },
  initialGlobals: { theme: "dark" },
  globalTypes: {
    theme: {
      description: "Terminal Editorial, both themes",
      toolbar: {
        title: "Theme",
        icon: "contrast",
        items: [
          { value: "dark", title: "Dark" },
          { value: "light", title: "Light" },
        ],
        dynamicTitle: true,
      },
    },
  },
};

export default preview;
