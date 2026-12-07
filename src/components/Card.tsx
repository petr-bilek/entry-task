import styled from 'styled-components';
import {colors, radii, shadows} from '../theme/tokens';

export const Card = styled.div`
  padding: 24px;
  border-radius: ${radii.card};
  background: ${colors.fill.white};
  box-shadow: ${shadows.card};

  @media (max-width: 480px) {
    padding: 16px;
  }
`;
