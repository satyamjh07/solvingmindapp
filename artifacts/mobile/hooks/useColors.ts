import colors from "@/constants/colors";
import { useTheme } from "@/contexts/ThemeContext";

export function useColors() {
  const { resolvedTheme } = useTheme();
  const palette =
    resolvedTheme === "light" ? colors.lightMode : colors.dark;
  return { ...palette, radius: colors.radius };
}
