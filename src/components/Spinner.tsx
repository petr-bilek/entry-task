import {useTranslation} from 'react-i18next';
import styled, {keyframes} from 'styled-components';
import {colors} from '../theme/tokens';

const spin = keyframes`
  to {
    transform: rotate(360deg);
  }
`;

const Circle = styled.div`
  width: 32px;
  height: 32px;
  margin: 48px auto;
  border: 3px solid ${colors.fill.grayHover};
  border-top-color: ${colors.fill.brand};
  border-radius: 50%;
  animation: ${spin} 0.8s linear infinite;
`;

export function Spinner() {
  const {t} = useTranslation();

  return <Circle role="status" aria-label={t('common.loading')} />;
}
