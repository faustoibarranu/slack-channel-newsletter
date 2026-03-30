import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import WelcomePage from '@/diplomat/presentation/pages/Welcome';
import { ThemeProvider } from '@/diplomat/presentation/context/ThemeContext';
import '@/diplomat/presentation/i18n';

function renderWelcome() {
  return render(
    <MemoryRouter>
      <ThemeProvider>
        <WelcomePage />
      </ThemeProvider>
    </MemoryRouter>,
  );
}

describe('WelcomePage', () => {
  it('renders hero title', () => {
    renderWelcome();
    expect(screen.getByText('TuringLab Webapp Template')).toBeInTheDocument();
  });

  it('renders all 6 feature cards', () => {
    renderWelcome();
    expect(screen.getByText('React 18')).toBeInTheDocument();
    expect(screen.getByText('TypeScript')).toBeInTheDocument();
    expect(screen.getByText('Ant Design')).toBeInTheDocument();
    expect(screen.getByText('Express API')).toBeInTheDocument();
    expect(screen.getByText('DynamoDB')).toBeInTheDocument();
    expect(screen.getByText('Docker + Deploy')).toBeInTheDocument();
  });

  it('renders getting started section', () => {
    renderWelcome();
    expect(screen.getByText('Getting Started')).toBeInTheDocument();
    expect(screen.getByText('Open this project in your AI agent')).toBeInTheDocument();
    expect(screen.getByText('Deploy to TuringHosting')).toBeInTheDocument();
  });
});
