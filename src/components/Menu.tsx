import {type FocusEvent, type ReactNode, useEffect, useId, useRef, useState} from 'react';
import styled from 'styled-components';
import {colors, fontSizes, radii, shadows} from '../theme/tokens';

const Wrapper = styled.div`
  position: relative;
  min-width: 0;
`;

const Trigger = styled.button`
  display: flex;
  gap: 8px;
  align-items: center;
  max-width: 100%;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;

  &:disabled {
    opacity: 0.6;
    cursor: default;
  }
`;

const List = styled.div`
  position: absolute;
  /* Right under the trigger, whatever the padding around it. */
  top: calc(100% + 2px);
  right: 0;
  z-index: 5;
  min-width: 150px;
  padding: 4px;
  border-radius: ${radii.menu};
  background: ${colors.fill.white};
  box-shadow: ${shadows.menu};
`;

const Item = styled.button<{$danger?: boolean}>`
  display: block;
  width: 100%;
  padding: 8px 12px;
  border: 0;
  border-radius: ${radii.control};
  background: none;
  color: ${({$danger}) => ($danger ? colors.text.danger : colors.text.primary)};
  font: inherit;
  font-size: ${fontSizes.text.small};
  text-align: left;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: ${colors.fill.gray};
  }
`;

export type MenuItem = {label: string; onSelect: () => void; danger?: boolean};

// A disclosure: a button that shows a list of action buttons under it (no menu roles, so no arrow keys expected; Tab
// reaches the actions). A click outside, Escape or Tab to another element closes it.
type Props = {
  trigger: ReactNode;
  items: MenuItem[];
  // The trigger's accessible name when it shows only an icon.
  label?: string;
  disabled?: boolean;
};

export function Menu({trigger, items, label, disabled}: Props) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const wrapper = useRef<HTMLDivElement>(null);
  const triggerButton = useRef<HTMLButtonElement>(null);

  // On the document: after Tab out of the page the focus is on body, outside the menu.
  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: MouseEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      triggerButton.current?.focus();
    };
    document.addEventListener('mousedown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  // Focus moved to another element (Tab). Not on a blur to nowhere: Safari does not focus a clicked button, so a
  // click on the trigger would close the menu here and reopen it in onClick.
  const closeOnFocusOut = (event: FocusEvent) => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  };

  return (
    <Wrapper ref={wrapper} onBlur={closeOnFocusOut}>
      <Trigger
        ref={triggerButton}
        type="button"
        aria-label={label}
        disabled={disabled}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
      >
        {trigger}
      </Trigger>
      {open && (
        <List id={id}>
          {items.map(({label, onSelect, danger}) => (
            <Item
              key={label}
              type="button"
              $danger={danger}
              onClick={() => {
                setOpen(false);
                onSelect();
              }}
            >
              {label}
            </Item>
          ))}
        </List>
      )}
    </Wrapper>
  );
}
