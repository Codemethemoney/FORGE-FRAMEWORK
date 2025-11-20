import React from 'react';
import PropTypes from 'prop-types';
import './Button.css';

/**
 * A reusable button component with hover effects and customizable styling
 * 
 * @param {Object} props - Component properties
 * @param {React.ReactNode} props.children - Button content (text, icons, etc.)
 * @param {Function} props.onClick - Click event handler
 * @param {string} props.variant - Button style variant ('primary', 'secondary', 'outline', 'danger')
 * @param {string} props.size - Button size ('small', 'medium', 'large')
 * @param {boolean} props.disabled - Whether the button is disabled
 * @param {string} props.type - Button type attribute ('button', 'submit', 'reset')
 * @param {string} props.className - Additional CSS classes
 * @param {Object} props.style - Inline styles
 * @param {string} props.ariaLabel - Accessibility label for screen readers
 * @returns {JSX.Element} Button component
 */
const Button = ({
  children,
  onClick,
  variant = 'primary',
  size = 'medium',
  disabled = false,
  type = 'button',
  className = '',
  style = {},
  ariaLabel,
  ...rest
}) => {
  /**
   * Handles button click events
   * Prevents execution if button is disabled
   * 
   * @param {Event} event - Click event object
   */
  const handleClick = (event) => {
    // Prevent click handler execution if button is disabled
    if (disabled) {
      event.preventDefault();
      return;
    }
    
    // Execute the provided onClick handler if it exists
    if (onClick && typeof onClick === 'function') {
      onClick(event);
    }
  };

  /**
   * Combines multiple CSS classes into a single string
   * Includes base class, variant, size, disabled state, and custom classes
   */
  const buttonClasses = [
    'btn', // Base button class
    `btn--${variant}`, // Variant-specific styling
    `btn--${size}`, // Size-specific styling
    disabled ? 'btn--disabled' : '', // Disabled state styling
    className // Additional custom classes
  ].filter(Boolean).join(' '); // Remove empty strings and join

  return (
    <button
      type={type}
      className={buttonClasses}
      onClick={handleClick}
      disabled={disabled}
      style={style}
      aria-label={ariaLabel}
      aria-disabled={disabled}
      {...rest}
    >
      {children}
    </button>
  );
};

// PropTypes for runtime type checking and documentation
Button.propTypes = {
  children: PropTypes.node.isRequired,
  onClick: PropTypes.func,
  variant: PropTypes.oneOf(['primary', 'secondary', 'outline', 'danger']),
  size: PropTypes.oneOf(['small', 'medium', 'large']),
  disabled: PropTypes.bool,
  type: PropTypes.oneOf(['button', 'submit', 'reset']),
  className: PropTypes.string,
  style: PropTypes.object,
  ariaLabel: PropTypes.string
};

export default Button;