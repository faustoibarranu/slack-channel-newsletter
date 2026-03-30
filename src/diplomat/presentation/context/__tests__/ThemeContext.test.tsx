import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ThemeProvider, useTheme } from '../ThemeContext';

function TestConsumer() {
  const { isDark, toggleTheme } = useTheme();
  return (
    <div>
      <span data-testid="mode">{isDark ? 'dark' : 'light'}</span>
      <button onClick={toggleTheme}>toggle</button>
    </div>
  );
}

beforeEach(() => {
  localStorage.clear();
});

describe('ThemeContext', () => {
  it('provides default light theme (matchMedia returns false)', () => {
    render(
      <ThemeProvider>
        <TestConsumer />
      </ThemeProvider>,
    );

    expect(screen.getByTestId('mode').textContent).toBe('light');
  });

  it('toggles between light and dark', () => {
    render(
      <ThemeProvider>
        <TestConsumer />
      </ThemeProvider>,
    );

    const btn = screen.getByRole('button', { name: 'toggle' });

    fireEvent.click(btn);
    expect(screen.getByTestId('mode').textContent).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    fireEvent.click(btn);
    expect(screen.getByTestId('mode').textContent).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('persists theme to localStorage', () => {
    render(
      <ThemeProvider>
        <TestConsumer />
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'toggle' }));
    expect(localStorage.getItem('app-theme')).toBe('dark');

    fireEvent.click(screen.getByRole('button', { name: 'toggle' }));
    expect(localStorage.getItem('app-theme')).toBe('light');
  });

  it('throws when useTheme is used outside provider', () => {
    expect(() => render(<TestConsumer />)).toThrow(
      'useTheme must be used within ThemeProvider',
    );
  });
});
