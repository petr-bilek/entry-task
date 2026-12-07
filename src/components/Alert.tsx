import type {ReactNode, Ref} from 'react';
import styled from 'styled-components';
import {colors, fontSizes, radii} from '../theme/tokens';

const Box = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
  padding: 8px 12px;
  border: 1px solid ${colors.border.danger};
  border-radius: ${radii.menu};
  background: ${colors.fill.white};
  color: ${colors.text.danger};
  font-size: ${fontSizes.text.small};

  /* Focused by script after a failed submit, not a control: no focus ring. */
  &:focus {
    outline: none;
  }
`;

type Props = {
  children: ReactNode;
  // A button next to the message ("Try again").
  action?: ReactNode;
  // ref and tabIndex -1 let a form move the focus to its message.
  ref?: Ref<HTMLDivElement>;
  tabIndex?: number;
};

export function Alert({children, action, ref, tabIndex}: Props) {
  return (
    <Box role="alert" ref={ref} tabIndex={tabIndex}>
      <span>{children}</span>
      {action}
    </Box>
  );
}
