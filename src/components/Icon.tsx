import styled from 'styled-components';

// An icon of src/assets/icons in the text colour: the SVG is a mask over currentColor (an <img> would draw it black).
// The URL in double quotes: Vite inlines a small SVG as a data URI with apostrophes (Prettier would make quotes single).
export const Icon = styled.span.attrs({'aria-hidden': true})<{$src: string}>`
  display: inline-block;
  flex: none;
  width: 16px;
  height: 16px;
  background-color: currentColor;
  mask: url(${({$src}) => JSON.stringify($src)}) center / contain no-repeat;
`;
