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
`;

const List = styled.div`
  position: absolute;
  top: 36px;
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

// A button that opens a list of actions under it; a click outside, Escape or Tab to another element closes it.
export function Menu({trigger, items}: {trigger: ReactNode; items: MenuItem[]}) {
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
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
      >
        {trigger}
      </Trigger>
      {open && (
        <List id={id} role="menu">
          {items.map(({label, onSelect, danger}, index) => (
            <Item
              key={label}
              type="button"
              role="menuitem"
              $danger={danger}
              autoFocus={index === 0}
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
