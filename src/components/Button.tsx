import styled, {css} from 'styled-components';
import {colors, fontSizes, fontWeights, radii} from '../theme/tokens';

type Variant = 'primary' | 'ghost' | 'danger';

const variants = {
  primary: css`
    background: ${colors.fill.brand};
    color: ${colors.text.white};

    &:hover:not(:disabled) {
      background: ${colors.fill.brandHover};
    }
  `,
  ghost: css`
    background: ${colors.fill.gray};
    color: ${colors.text.primary};

    &:hover:not(:disabled) {
      background: ${colors.fill.grayHover};
    }
  `,
  danger: css`
    background: ${colors.fill.gray};
    color: ${colors.text.danger};

    &:hover:not(:disabled) {
      background: ${colors.fill.grayHover};
    }
  `,
};

// Also a link (as={Link}): hence :not(:disabled), which a link matches and :enabled does not.
export const Button = styled.button<{$variant?: Variant; $block?: boolean}>`
  display: inline-flex;
  gap: 8px;
  align-items: center;
  justify-content: center;
  width: ${({$block}) => ($block ? '100%' : 'auto')};
  padding: 10px 20px;
  border: 0;
  border-radius: ${radii.button};
  font: inherit;
  font-size: ${fontSizes.text.small};
  font-weight: ${fontWeights.text.alternative};
  cursor: pointer;
  ${({$variant = 'primary'}) => variants[$variant]}

  &:disabled {
    opacity: 0.6;
    cursor: default;
  }
`;
