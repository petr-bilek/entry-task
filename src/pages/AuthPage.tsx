import {useMutation} from '@tanstack/react-query';
import {type FormEvent, useEffect, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {Link} from 'react-router';
import styled from 'styled-components';
import {login, register} from '../api/auth';
import type {Registration} from '../api/types';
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

const FIELDS = ['username', 'password', 'passwordConfirmation'];

// Login and registration differ only in texts, the API call and where the link leads.
function AuthPage({kind}: {kind: 'login' | 'register'}) {
  const {t} = useTranslation();
  const {signIn} = useAuth();
  const registering = kind === 'register';
  const [errors, setErrors] = useState<ErrorMessages>({fields: {}});
  const form = useRef<HTMLFormElement>(null);
  const formAlert = useRef<HTMLDivElement>(null);
  const {mutate, isPending} = useMutation({
    // Login trims like the prototype (the backend does not); registration leaves it to the backend.
    mutationFn: (values: Registration) =>
      registering
        ? register(values)
        : login({username: values.username.trim(), password: values.password}),
    onSuccess: signIn,
    onError: (error) => setErrors(formErrorMessages(error, FIELDS)),
  });

  // Only the mandatory fields are checked here; lengths, characters and the matching confirmation are the
  // backend's (422).
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (name: string) => String(data.get(name) ?? '');
    const values = {
      username: value('username'),
      password: value('password'),
      passwordConfirmation: value('passwordConfirmation'),
    };
    const fields: Record<string, Message> = {};
    if (!values.username.trim()) fields.username = {key: 'form.mandatory'};
    if (!values.password) fields.password = {key: 'form.mandatory'};
    if (registering && !values.passwordConfirmation) {
      fields.passwordConfirmation = {key: 'form.mandatory'};
    }
    setErrors({fields});
    if (!Object.keys(fields).length) mutate(values);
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
            hint={registering ? t('register.usernameHint') : undefined}
          />
          <PasswordField
            id="password"
            name="password"
            label={t('form.password')}
            autoComplete={registering ? 'new-password' : 'current-password'}
            required
            error={fieldError('password')}
            hint={registering ? t('register.passwordHint') : undefined}
          />
          {registering && (
            <PasswordField
              id="passwordConfirmation"
              name="passwordConfirmation"
              label={t('form.passwordConfirmation')}
              autoComplete="new-password"
              required
              error={fieldError('passwordConfirmation')}
            />
          )}
          <Button type="submit" $block disabled={isPending}>
            {t(`${kind}.submit`)}
            <Icon $src={forwardIcon} />
          </Button>
        </form>
        <Switch>
          {t(`${kind}.switch`)} <Link to={`/${other}`}>{t(`${other}.link`)}</Link>
        </Switch>
      </Card>
    </Center>
  );
}

export const LoginPage = () => <AuthPage kind="login" />;

export const RegisterPage = () => <AuthPage kind="register" />;
