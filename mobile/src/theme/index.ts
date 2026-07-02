// Shared design tokens for PlayMatch. Plain RN StyleSheet + this theme module
// is used everywhere instead of a CSS-in-JS/Tailwind library, per project
// constraints (keeps the build simple and reliable).

export const colors = {
  primary: "#FF6B6B", // coral
  primaryDark: "#E85555",
  secondary: "#2EC4B6", // trust teal
  background: "#FFF9F5",
  surface: "#FFFFFF",
  textPrimary: "#2D2A32",
  textSecondary: "#6B6570",
  success: "#2A9D8F", // also used as "verified" color
  danger: "#E63946",
  border: "#F0E4DD",
  white: "#FFFFFF",
  overlay: "rgba(45, 42, 50, 0.5)",
} as const;

export const radii = {
  sm: 8,
  md: 14,
  lg: 22,
  pill: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const fontSizes = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 20,
  xl: 26,
  xxl: 32,
} as const;

export const shadow = {
  card: {
    shadowColor: "#2D2A32",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
} as const;

export const theme = {
  colors,
  radii,
  spacing,
  fontSizes,
  shadow,
} as const;

export type Theme = typeof theme;
export default theme;
