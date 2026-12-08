import {useMutation} from '@tanstack/react-query';
import {type FormEvent, useEffect, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {Link} from 'react-router';
import styled from 'styled-components';
import {login, register} from '../api/auth';
import forwardIcon from '../assets/icons/icon-forward.svg';
import logo from '../assets/logo-wordmark.svg';
import {Notice, useAuth} from '../auth/AuthProvider';
import {Alert} from '../components/Alert';
import {Button} from '../components/Button';
import {Card} from '../components/Card';
import {Icon} from '../components/Icon';
import {PasswordField} from '../components/PasswordField';
import {TextField} from '../components/TextField';
import {colors, fontSizes, fontWeights} from '../theme/tokens';
import {
  type ErrorMessages,
  formErrorMessages,
  type Message,
  messageText,
} from '../utils/errorMessages';

const Center = styled.main`
  max-width: 440px;
  margin: 24px auto 0;
`;

const Logo = styled.img`
  display: block;
  height: 32px;
  margin: 0 auto 24px;
`;

const Title = styled.h1`
  font-size: ${fontSizes.heading[3]};
  font-weight: ${fontWeights.heading[1]};
`;

const Intro = styled.p`
  margin: 8px 0 24px;
  color: ${colors.text.secondary};
  font-size: ${fontSizes.text.small};
`;

const Switch = styled.p`
  margin-top: 16px;
  color: ${colors.text.secondary};
  font-size: ${fontSizes.text.small};
  text-align: center;

  a {
    color: ${colors.fill.brand};
    font-weight: ${fontWeights.text.alternative};
  }

  a:hover {
    text-decoration: underline;
  }
`;

const FIELDS = ['username', 'password'];

// Login and registration differ only in texts, the API call and where the link leads.
function AuthPage({kind}: {kind: 'login' | 'register'}) {
  const {t} = useTranslation();
  const {dismissNotice, signIn} = useAuth();
  const [errors, setErrors] = useState<ErrorMessages>({fields: {}});
  const form = useRef<HTMLFormElement>(null);
  const formAlert = useRef<HTMLDivElement>(null);
  const {mutate, isPending} = useMutation({
    mutationFn: kind === 'login' ? login : register,
    onSuccess: signIn,
    onError: (error) => setErrors(formErrorMessages(error, FIELDS)),
  });

  // Only the mandatory fields are checked here; lengths and characters are the backend's (422).
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const username = String(data.get('username'));
    const password = String(data.get('password'));
    const fields: Record<string, Message> = {};
    if (!username.trim()) fields.username = {key: 'form.mandatory'};
    if (!password) fields.password = {key: 'form.mandatory'};
    setErrors({fields});
    // Login trims like the prototype (the backend does not); registration leaves it to the backend.
    if (!Object.keys(fields).length) {
      mutate({username: kind === 'login' ? username.trim() : username, password});
    }
  };

  // The disabled button drops the focus during the request: it goes to the first field with an error, whose message
  // a screen reader then reads, or to the message of the form (401, 429, 5xx).
  useEffect(() => {
    const field = form.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]');
    (field ?? formAlert.current)?.focus();
  }, [errors]);

  const other = kind === 'login' ? 'register' : 'login';
  const fieldError = (name: string) => {
    const message = errors.fields[name];
    return message && messageText(t, message);
  };

  return (
    <Center>
      <title>{t(`${kind}.documentTitle`)}</title>
      <Logo src={logo} alt={t('app.title')} />
      <Notice />
      <Card>
        <Title>{t(`${kind}.title`)}</Title>
        <Intro>{t(`${kind}.intro`)}</Intro>
        {errors.message && (
          <Alert ref={formAlert} tabIndex={-1}>
            {messageText(t, errors.message)}
          </Alert>
        )}
        <form ref={form} noValidate onSubmit={submit}>
          <TextField
            id="username"
            name="username"
            label={t('form.username')}
            autoComplete="username"
            required
            error={fieldError('username')}
          />
          <PasswordField
            id="password"
            name="password"
            label={t('form.password')}
            autoComplete={kind === 'login' ? 'current-password' : 'new-password'}
            required
            error={fieldError('password')}
          />
          <Button type="submit" $block disabled={isPending}>
            {t(`${kind}.submit`)}
            <Icon $src={forwardIcon} />
          </Button>
        </form>
        {/* The notice (an expired session) belongs to the page it came with, not to the other form. */}
        <Switch>
          {t(`${kind}.switch`)}{' '}
          <Link to={`/${other}`} onClick={dismissNotice}>
            {t(`${other}.link`)}
          </Link>
        </Switch>
      </Card>
    </Center>
  );
}

export const LoginPage = () => <AuthPage kind="login" />;

export const RegisterPage = () => <AuthPage kind="register" />;
