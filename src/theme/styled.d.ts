import 'styled-components';
import type {
  colors,
  fontFamily,
  fontSizes,
  fontWeights,
  gradients,
  monoFontFamily,
  radii,
  shadows,
} from './tokens';

// The theme of ThemeProvider (src/index.tsx) is the design tokens.
declare module 'styled-components' {
  export interface DefaultTheme {
    colors: typeof colors;
    fontFamily: typeof fontFamily;
    monoFontFamily: typeof monoFontFamily;
    fontSizes: typeof fontSizes;
    fontWeights: typeof fontWeights;
    radii: typeof radii;
    gradients: typeof gradients;
    shadows: typeof shadows;
  }
}
