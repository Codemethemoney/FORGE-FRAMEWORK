import React from 'react';
import { render, screen } from '@testing-library/react';
import CreateAngularproject from './CreateAngularproject';

describe('CreateAngularproject', () => {
  test('renders component', () => {
    render(<CreateAngularproject />);
    expect(screen.getByText(/generated CreateAngularproject/i)).toBeInTheDocument();
  });
});