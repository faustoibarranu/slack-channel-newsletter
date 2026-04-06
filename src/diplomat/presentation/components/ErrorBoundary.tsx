import { Component, type ReactNode, type ErrorInfo } from 'react';
import { Result, Button } from 'antd';
import i18n from '@/diplomat/presentation/i18n';

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export default class ErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    error: null,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <Result
          status="error"
          title={i18n.t('error.title')}
          subTitle={this.state.error?.message || i18n.t('error.defaultMessage')}
          extra={
            <Button
              type="primary"
              onClick={() => this.setState({ hasError: false, error: null })}
            >
              {i18n.t('error.tryAgain')}
            </Button>
          }
        />
      );
    }

    return this.props.children;
  }
}
