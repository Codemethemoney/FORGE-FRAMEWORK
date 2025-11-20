import React from 'react';
import { render, screen } from '@testing-library/react';
import Createasimpletodolis from './Createasimpletodolis';

describe('Createasimpletodolis', () => {
  test('renders component', () => {
    render(<Createasimpletodolis />);
    expect(screen.getByText(/generated Createasimpletodolis/i)).toBeInTheDocument();
  });
});