import React from 'react';
import { render, screen } from '@testing-library/react';
import CreateaReactTodoappl from './CreateaReactTodoappl';

describe('CreateaReactTodoappl', () => {
  test('renders component', () => {
    render(<CreateaReactTodoappl />);
    expect(screen.getByText(/generated CreateaReactTodoappl/i)).toBeInTheDocument();
  });
});