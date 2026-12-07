import styled from 'styled-components';
import {colors, fontSizes, gradients} from '../theme/tokens';
import {initials} from '../utils/initials';

const Circle = styled.span.attrs({'aria-hidden': true})`
  display: grid;
  flex: none;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: ${gradients.avatar};
  color: ${colors.text.white};
  font-size: ${fontSizes.text.xxsmall};
`;

// Decorative: the username next to it names the user.
export const Avatar = ({username}: {username: string}) => <Circle>{initials(username)}</Circle>;
