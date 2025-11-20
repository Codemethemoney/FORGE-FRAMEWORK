import React from 'react';
import { render, screen } from '@testing-library/react';
import Quickscaffoldtest from './Quickscaffoldtest';

describe('Quickscaffoldtest', () => {
  test('renders component', () => {
    render(<Quickscaffoldtest />);
    expect(screen.getByText(/generated Quickscaffoldtest/i)).toBeInTheDocument();
  });
});