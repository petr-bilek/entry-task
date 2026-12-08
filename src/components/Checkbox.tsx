import styled from 'styled-components';
import {colors} from '../theme/tokens';

const Circle = styled.button`
  display: grid;
  flex: none;
  place-items: center;
  width: 20px;
  height: 20px;
  margin-top: 2px;
  padding: 0;
  border: 1.5px solid ${colors.border.gray};
  border-radius: 50%;
  background: ${colors.fill.white};
  cursor: pointer;

  &[aria-checked='true'] {
    border-color: ${colors.fill.brand};
    background: ${colors.fill.brand};
  }

  /* The tick */
  &[aria-checked='true']::after {
    content: '';
    width: 5px;
    height: 9px;
    border: solid ${colors.text.white};
    border-width: 0 2px 2px 0;
    transform: rotate(45deg) translate(-1px, -1px);
  }

  &:disabled {
    opacity: 0.6;
    cursor: default;
  }
`;

type Props = {checked: boolean; label: string; disabled?: boolean; onChange: () => void};

// The round checkbox of the prototype: a button with the checkbox role, so Space and Enter toggle it.
export const Checkbox = ({checked, label, disabled, onChange}: Props) => (
  <Circle
    type="button"
    role="checkbox"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={onChange}
  />
);
