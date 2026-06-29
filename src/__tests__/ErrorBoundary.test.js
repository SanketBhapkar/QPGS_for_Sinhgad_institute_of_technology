/**
 * Tests for ErrorBoundary offline error detection
 * Tests: network error detection, offline error UI, generic error UI
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import ErrorBoundary from '../ErrorBoundary';

// Component that throws
function ThrowError({ message }) {
  throw new Error(message);
}

// Save original
const originalOnLine = Object.getOwnPropertyDescriptor(navigator, 'onLine');

describe('ErrorBoundary', () => {
  beforeEach(() => {
    // Suppress console.error from React error boundary
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('renders children when no error', () => {
    render(
      <ErrorBoundary>
        <div>Normal content</div>
      </ErrorBoundary>
    );

    expect(screen.getByText('Normal content')).toBeInTheDocument();
  });

  test('renders generic error UI for non-network errors', () => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => true,
    });

    render(
      <ErrorBoundary>
        <ThrowError message="TypeError: undefined is not a function" />
      </ErrorBoundary>
    );

    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    expect(screen.getByText('Refresh Page')).toBeInTheDocument();
  });

  test('renders offline error UI when navigator is offline', () => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => false,
    });

    render(
      <ErrorBoundary>
        <ThrowError message="Some random error" />
      </ErrorBoundary>
    );

    expect(screen.getByText('Connection Error')).toBeInTheDocument();
    expect(screen.getByText('Retry')).toBeInTheDocument();
  });

  test('renders offline error UI for network-related errors', () => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => true,
    });

    render(
      <ErrorBoundary>
        <ThrowError message="Failed to load resource: network error" />
      </ErrorBoundary>
    );

    expect(screen.getByText('Connection Error')).toBeInTheDocument();
    expect(screen.getByText(/Unable to load resources/)).toBeInTheDocument();
    expect(screen.getByText('Retry')).toBeInTheDocument();
  });

  test('renders offline error UI for fetch errors', () => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => true,
    });

    render(
      <ErrorBoundary>
        <ThrowError message="fetch failed: connection refused" />
      </ErrorBoundary>
    );

    expect(screen.getByText('Connection Error')).toBeInTheDocument();
  });

  test('retry button reloads the page', () => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => false,
    });

    const reloadMock = jest.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...window.location, reload: reloadMock },
    });

    render(
      <ErrorBoundary>
        <ThrowError message="offline error" />
      </ErrorBoundary>
    );

    fireEvent.click(screen.getByText('Retry'));
    expect(reloadMock).toHaveBeenCalled();
  });

  test('shows appropriate emoji for error type', () => {
    // Offline error should show 📡
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => false,
    });

    const { container, unmount } = render(
      <ErrorBoundary>
        <ThrowError message="error" />
      </ErrorBoundary>
    );

    expect(container.textContent).toContain('📡');
    unmount();

    // Generic error should show ⚠️
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => true,
    });

    const { container: container2 } = render(
      <ErrorBoundary>
        <ThrowError message="TypeError: null reference" />
      </ErrorBoundary>
    );

    expect(container2.textContent).toContain('⚠️');
  });
});
