import type {ReactNode} from 'react';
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
`;

// An error message; action is a button next to it ("Try again").
export function Alert({children, action}: {children: ReactNode; action?: ReactNode}) {
  return (
    <Box role="alert">
      <span>{children}</span>
      {action}
    </Box>
  );
}
