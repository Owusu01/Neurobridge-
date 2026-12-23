import { Link } from 'react-router-dom';

const VARIANTS = {
  primary: 'bg-teal text-white hover:bg-teal-dark',
  navy: 'bg-navy text-white hover:bg-navy-light',
  outline: 'border border-field bg-white text-ink hover:bg-surface',
  quiet: 'text-teal hover:bg-teal-soft',
  danger: 'bg-danger text-white hover:opacity-90',
  light: 'bg-white text-navy hover:bg-mist',
};
const SIZES = { md: 'min-h-12 px-6 text-base', sm: 'min-h-11 px-4 text-[0.9375rem]', lg: 'min-h-14 px-7 text-lg' };
const cls = ({ variant = 'primary', size = 'md', className = '' }) =>
  `inline-flex items-center justify-center gap-2 rounded-xl py-2 text-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55 [&_svg]:h-5 [&_svg]:w-5 [&_svg]:shrink-0 ${VARIANTS[variant]} ${SIZES[size]} ${className}`;

export const Button = ({ variant, size, className, type = 'button', ...props }) =>
  <button type={type} className={cls({ variant, size, className })} {...props} />;
export const ButtonLink = ({ variant, size, className, ...props }) =>
  <Link className={cls({ variant, size, className })} {...props} />;
