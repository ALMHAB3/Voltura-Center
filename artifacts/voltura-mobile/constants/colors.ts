/**
 * Semantic design tokens for the mobile app.
 *
 * These tokens mirror the naming conventions used in web artifacts (index.css)
 * so that multi-artifact projects share a cohesive visual identity.
 *
 * Replace the placeholder values below with values that match the project's
 * brand. If a sibling web artifact exists, read its index.css and convert the
 * HSL values to hex so both artifacts use the same palette.
 *
 * To add dark mode, add a `dark` key with the same token names.
 * The useColors() hook will automatically pick it up.
 */

const colors = {
  light: {
    text: '#111427',
    tint: '#c1fa05',
    background: '#f6f2ea',
    foreground: '#111427',
    card: '#fcfbf8',
    cardForeground: '#111427',
    primary: '#c1fa05',
    primaryForeground: '#111427',
    secondary: '#111427',
    secondaryForeground: '#f6f2ea',
    muted: '#eae5dc',
    mutedForeground: '#55586d',
    accent: '#f65c2c',
    accentForeground: '#ffffff',
    destructive: '#bd2d22',
    destructiveForeground: '#ffffff',
    border: '#dbd4c7',
    input: '#c7beaf',
  },

  radius: 12,
};

export default colors;
