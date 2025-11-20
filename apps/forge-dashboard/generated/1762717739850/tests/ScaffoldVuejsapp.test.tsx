import React from 'react';
import { render, screen } from '@testing-library/react';
import ScaffoldVuejsapp from './ScaffoldVuejsapp';

describe('ScaffoldVuejsapp', () => {
  test('renders component', () => {
    render(<ScaffoldVuejsapp />);
    expect(screen.getByText(/generated ScaffoldVuejsapp/i)).toBeInTheDocument();
  });
});