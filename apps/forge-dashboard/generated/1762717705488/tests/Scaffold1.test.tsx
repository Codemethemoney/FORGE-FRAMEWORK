import React from 'react';
import { render, screen } from '@testing-library/react';
import Scaffold1 from './Scaffold1';

describe('Scaffold1', () => {
  test('renders component', () => {
    render(<Scaffold1 />);
    expect(screen.getByText(/generated Scaffold1/i)).toBeInTheDocument();
  });
});