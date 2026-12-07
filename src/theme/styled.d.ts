import 'styled-components';
import type {
  colors,
  fontFamily,
  fontSizes,
  fontWeights,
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
    shadows: typeof shadows;
  }
}
