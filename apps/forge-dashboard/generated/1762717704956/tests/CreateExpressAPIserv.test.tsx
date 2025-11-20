import React from 'react';
import { render, screen } from '@testing-library/react';
import CreateExpressAPIserv from './CreateExpressAPIserv';

describe('CreateExpressAPIserv', () => {
  test('renders component', () => {
    render(<CreateExpressAPIserv />);
    expect(screen.getByText(/generated CreateExpressAPIserv/i)).toBeInTheDocument();
  });
});