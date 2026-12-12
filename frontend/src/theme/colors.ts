// Learn-series look (shared with Learn English / Learn Excel): Plus Jakarta Sans
// for headings and numbers, Nunito for body text, soft off-white surfaces with
// bordered white cards, pill buttons. Each app keeps its own accent; Learn
// Python's is Python blue (#3776AB) with Python yellow as the secondary.
export const fonts = {
  display: "PlusJakartaSans-ExtraBold",
  displayBold: "PlusJakartaSans-Bold",
  displaySemi: "PlusJakartaSans-SemiBold",
  body: "Nunito-Regular",
  bodySemi: "Nunito-SemiBold",
  bodyBold: "Nunito-Bold",
} as const;

export interface ColorScheme {
  surface: string;
  onSurface: string;
  surfaceSecondary: string;
  onSurfaceSecondary: string;
  surfaceTertiary: string;
  onSurfaceTertiary: string;
  brand: string;
  onBrand: string;
  brandSecondary: string;
  onBrandSecondary: string;
  brandTertiary: string;
  onBrandTertiary: string;
  success: string;
  onSuccess: string;
  warning: string;
  error: string;
  onError: string;
  errorTertiary: string;
  info: string;
  border: string;
  borderStrong: string;
  divider: string;
  muted: string;
}

export const lightColors: ColorScheme = {
  surface: "#FAFAFA",
  onSurface: "#1A1C1E",
  surfaceSecondary: "#FFFFFF",
  onSurfaceSecondary: "#2E3135",
  surfaceTertiary: "#EEF1F5",
  onSurfaceTertiary: "#44484E",
  brand: "#3776AB",
  onBrand: "#FFFFFF",
  brandSecondary: "#FFD43B",
  onBrandSecondary: "#3D2E00",
  brandTertiary: "#E3EEF8",
  onBrandTertiary: "#1F4A70",
  success: "#22C55E",
  onSuccess: "#FFFFFF",
  warning: "#EAB308",
  error: "#EF4444",
  onError: "#FFFFFF",
  errorTertiary: "#FEE2E2",
  info: "#14B8A6",
  border: "#E5E7EB",
  borderStrong: "#D1D5DB",
  divider: "#F3F4F6",
  muted: "#6B7280",
};

export const darkColors: ColorScheme = {
  surface: "#121416",
  onSurface: "#F3F4F6",
  surfaceSecondary: "#1C1F23",
  onSurfaceSecondary: "#E5E7EB",
  surfaceTertiary: "#272B30",
  onSurfaceTertiary: "#D1D5DB",
  brand: "#4B8BBE",
  onBrand: "#FFFFFF",
  brandSecondary: "#FFE066",
  onBrandSecondary: "#3D2E00",
  brandTertiary: "#1E3A55",
  onBrandTertiary: "#DCEBF8",
  success: "#4ADE80",
  onSuccess: "#121416",
  warning: "#FDE047",
  error: "#F87171",
  onError: "#121416",
  errorTertiary: "#3B1D1D",
  info: "#2DD4BF",
  border: "#272B30",
  borderStrong: "#3F444B",
  divider: "#1F2226",
  muted: "#9CA3AF",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
};

export const radius = {
  sm: 6,
  md: 12,
  lg: 20,
  pill: 999,
};

export const THEME_PREFERENCES = ["system", "light", "dark"] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

// Scales lesson reading content (body copy, key points) only — headings, UI
// chrome and controls stay fixed size so the layout doesn't break.
export const TEXT_SIZE_SCALES = ["small", "medium", "large", "xlarge"] as const;
export type TextSizeScale = (typeof TEXT_SIZE_SCALES)[number];
export const TEXT_SIZE_LABELS: Record<TextSizeScale, string> = {
  small: "Small",
  medium: "Medium",
  large: "Large",
  xlarge: "Extra large",
};
export const TEXT_SIZE_MULTIPLIERS: Record<TextSizeScale, number> = {
  small: 0.875,
  medium: 1,
  large: 1.15,
  xlarge: 1.3,
};
