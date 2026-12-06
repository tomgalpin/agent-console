import type { ButtonHTMLAttributes, Ref } from 'react';
import './Button.css';

type Variant = 'primary' | 'secondary' | 'inverse' | 'quiet';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary: the one action that commits (Send email). inverse: recovery (Try again). quiet: text link style. */
  variant?: Variant | undefined;
  size?: 'md' | 'sm' | undefined;
  /** React 19 passes ref as a prop: used to put focus back on a button. */
  ref?: Ref<HTMLButtonElement> | undefined;
}

export function Button({ variant = 'secondary', size = 'md', className, type = 'button', ...rest }: ButtonProps) {
  const classes = ['btn', `btn--${variant}`, `btn--${size}`, className].filter(Boolean).join(' ');
  return <button type={type} className={classes} {...rest} />;
}
