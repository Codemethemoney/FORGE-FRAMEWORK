import React from 'react';
import './Button.css';

/**
 * A reusable Button component with hover effects and customizable variants
 * 
 * @param {Object} props - Component properties
 * @param {React.ReactNode} props.children - Button content (text, icons, etc.)
 * @param {string} [props.variant='primary'] - Button style variant ('primary', 'secondary', 'outline', 'danger')
 * @param {string} [props.size='medium'] - Button size ('small', 'medium', 'large')
 * @param {boolean} [props.disabled=false] - Whether the button is disabled
 * @param {boolean} [props.loading=false] - Whether the button is in loading state
 * @param {Function} [props.onClick] - Click event handler
 * @param {string} [props.className=''] - Additional CSS classes
 * @param {string} [props.type='button'] - Button type attribute
 * @param {...Object} props.rest - Additional props to spread to the button element
 * @returns {JSX.Element} Rendered button component
 */
const Button = ({
  children,
  variant = 'primary',
  size = 'medium',
  disabled = false,
  loading = false,
  onClick,
  className = '',
  type = 'button',
  ...rest
}) => {
  /**
   * Handles button click events
   * Prevents click when disabled or loading
   */
  const handleClick = (event) => {
    if (disabled || loading) {
      event.preventDefault();
      return;
    }
    
    if (onClick) {
      onClick(event);
    }
  };

  // Combine CSS classes based on props
  const buttonClasses = [
    'btn',
    `btn--${variant}`,
    `btn--${size}`,
    disabled && 'btn--disabled',
    loading && 'btn--loading',
    className
  ]
    .filter(Boolean) // Remove falsy values
    .join(' ');

  return (
    <button
      type={type}
      className={buttonClasses}
      onClick={handleClick}
      disabled={disabled || loading}
      aria-disabled={disabled || loading}
      {...rest}
    >
      {loading && (
        <span className="btn__spinner" aria-hidden="true">
          <svg className="btn__spinner-icon" viewBox="0 0 24 24">
            <circle
              className="btn__spinner-circle"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="3"
              fill="none"
              strokeLinecap="round"
            />
          </svg>
        </span>
      )}
      <span className={`btn__content ${loading ? 'btn__content--loading' : ''}`}>
        {children}
      </span>
    </button>
  );
};

export default Button;