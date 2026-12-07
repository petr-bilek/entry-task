import {useTranslation} from 'react-i18next';
import styled from 'styled-components';
import logo from '../assets/logo-wordmark.svg';
import {useAuth} from '../auth/AuthProvider';
import {fontSizes, fontWeights} from '../theme/tokens';
import {Avatar} from './Avatar';
import {Menu} from './Menu';

const Bar = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 24px 0;
`;

const Logo = styled.img`
  display: block;
  flex: none;
  height: 28px;
`;

// A username of up to 50 characters without spaces is cut with an ellipsis instead of widening the page.
const User = styled.span`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: ${fontSizes.text.small};
  font-weight: ${fontWeights.text.alternative};
`;

export function TopBar({username}: {username: string}) {
  const {t} = useTranslation();
  const {logOut} = useAuth();

  return (
    <Bar>
      <Logo src={logo} alt={t('app.title')} />
      <Menu
        trigger={
          <>
            <Avatar username={username} />
            <User title={username}>{username}</User>
          </>
        }
        items={[{label: t('topBar.logOut'), onSelect: logOut}]}
      />
    </Bar>
  );
}
