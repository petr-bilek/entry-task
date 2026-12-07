import {type ComponentProps, useState} from 'react';
import {useTranslation} from 'react-i18next';
import styled from 'styled-components';
import hideIcon from '../assets/icons/icon-hide.svg';
import showIcon from '../assets/icons/icon-show.svg';
import {colors} from '../theme/tokens';
import {Icon} from './Icon';
import {TextField} from './TextField';

const Eye = styled.button`
  display: grid;
  align-self: stretch;
  place-items: center;
  padding: 0 12px;
  border: 0;
  background: none;
  color: ${colors.text.primary};
  cursor: pointer;
`;

export function PasswordField(props: Omit<ComponentProps<typeof TextField>, 'type' | 'children'>) {
  const {t} = useTranslation();
  const [visible, setVisible] = useState(false);

  return (
    <TextField {...props} type={visible ? 'text' : 'password'}>
      <Eye
        type="button"
        aria-label={t(visible ? 'password.hide' : 'password.show')}
        onClick={() => setVisible(!visible)}
      >
        <Icon $src={visible ? hideIcon : showIcon} />
      </Eye>
    </TextField>
  );
}
