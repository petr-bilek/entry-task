import type {InputHTMLAttributes, ReactNode} from 'react';
import styled from 'styled-components';
import {colors, fontSizes, radii} from '../theme/tokens';

const Field = styled.div`
  margin-bottom: 16px;
`;

const Label = styled.label`
  display: block;
  margin-bottom: 4px;
  font-size: ${fontSizes.text.xsmall};
`;

const Required = styled.i.attrs({'aria-hidden': true})`
  color: ${colors.text.danger};
  font-style: normal;
`;

const Box = styled.div<{$invalid: boolean}>`
  display: flex;
  align-items: center;
  border: 1px solid ${({$invalid}) => ($invalid ? colors.border.danger : colors.border.gray)};
  border-radius: ${radii.field};
  background: ${colors.fill.white};

  &:focus-within {
    border-color: ${({$invalid}) => ($invalid ? colors.border.danger : colors.border.brand)};
  }
`;

const Input = styled.input`
  flex: 1;
  min-width: 0;
  padding: 10px 12px;
  border: 0;
  outline: 0;
  background: none;
  color: ${colors.text.primary};
  font: inherit;
  font-size: ${fontSizes.text.small};

  textarea& {
    min-height: 96px;
    resize: vertical;
  }
`;

const Hint = styled.div<{$error: boolean}>`
  margin-top: 4px;
  color: ${({$error}) => ($error ? colors.text.danger : colors.text.secondary)};
  font-size: ${fontSizes.text.xsmall};
`;

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & {
  id: string;
  label: string;
  error?: string;
  // The rules of the field, shown under it until an error takes their place.
  hint?: string;
  // A textarea for a longer text (the description of a todo).
  multiline?: boolean;
  // Placed after the input inside its border (the eye of PasswordField).
  children?: ReactNode;
};

export function TextField({
  id,
  label,
  error,
  hint,
  required,
  multiline,
  children,
  ...input
}: Props) {
  const hintId = `${id}-hint`;
  const description = error || hint;

  return (
    <Field>
      <Label htmlFor={id}>
        {required && <Required>* </Required>}
        {label}
      </Label>
      <Box $invalid={!!error}>
        <Input
          as={multiline ? 'textarea' : 'input'}
          id={id}
          aria-required={required}
          aria-invalid={!!error}
          aria-describedby={description ? hintId : undefined}
          {...input}
        />
        {children}
      </Box>
      {description && (
        <Hint id={hintId} $error={!!error}>
          {description}
        </Hint>
      )}
    </Field>
  );
}
