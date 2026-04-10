---
name: webapp-testing
description: Testing patterns for AI Lab web apps using Vitest, Testing Library, and supertest. Server tests with createApp(mockDb), client component/hook tests, test file co-location. Use when writing, running, or debugging tests.
---

# Testing Patterns

Reference skill for writing and running tests in AI Lab apps. The template comes with **Vitest** pre-configured and 42 passing tests across 8 suites.

## When to use

- Writing tests for new features (server routes, components, hooks)
- Running the test suite before deploying
- Debugging test failures
- User asks to verify the app works

## Commands

```bash
npm test               # Run all tests once
npm run test:watch     # Run tests in watch mode (re-runs on file changes)
npm run test:coverage  # Run tests with coverage report
npx tsc --noEmit       # Type-check (not tests, but run alongside)
```

## Test configuration

`vitest.config.ts` at the project root:

- **Default environment:** `jsdom` (browser-like, for React components)
- **Server tests:** `node` environment (via `environmentMatchGlobs: [['server/**', 'node']]`)
- **Setup file:** `src/test/setup.ts` (imports `@testing-library/jest-dom/vitest`, mocks `matchMedia`)
- **Path aliases:** Same as `vite.config.ts` (`@/*` resolves to `src/*`)
- **CSS:** Disabled (`css: false`) -- tests don't process stylesheets
- **Globals:** `true` -- `describe`, `it`, `expect`, `vi` available without import (but explicit imports are fine too)

## Test file co-location

Tests live in `__tests__/` folders next to the source files they test:

```
src/
├── config.ts
├── __tests__/
│   └── config.test.ts
├── infra/
│   ├── httpServerClient.ts
│   └── __tests__/
│       └── httpServerClient.test.ts
├── diplomat/
│   ├── serverClient.ts
│   ├── __tests__/
│   │   └── serverClient.test.ts
│   └── presentation/
│       ├── hooks/
│       │   ├── useApi.ts
│       │   └── __tests__/
│       │       └── useApi.test.ts
│       ├── context/
│       │   └── __tests__/
│       │       └── ThemeContext.test.tsx
│       └── components/
│           └── __tests__/
│               ├── WelcomePage.test.tsx
│               └── ErrorBoundary.test.tsx
server/
└── __tests__/
    └── routes.test.ts
```

## Server tests -- `createApp(mockDb)` + supertest

Server tests inject a mock `db` object into the Express app factory. No real DynamoDB is needed.

### Pattern

```typescript
// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

// Create mock db with vi.fn() for each method
const db = {
  getAllItems: vi.fn(),
  getItem: vi.fn(),
  createItem: vi.fn(),
  deleteItem: vi.fn(),
};

// Import the app factory and inject the mock
const { createApp } = await import('../app');
const app = createApp(db);

beforeEach(() => {
  vi.clearAllMocks();
});

describe('GET /project-name/api/items', () => {
  it('returns items array', async () => {
    const items = [{ id: '1', name: 'Test' }];
    db.getAllItems.mockResolvedValue(items);

    const res = await request(app).get('/project-name/api/items').expect(200);
    expect(res.body).toEqual(items);
    expect(db.getAllItems).toHaveBeenCalledOnce();
  });

  it('returns 500 on db error', async () => {
    db.getAllItems.mockRejectedValue(new Error('db fail'));

    const res = await request(app).get('/project-name/api/items').expect(500);
    expect(res.body).toEqual({ error: 'Failed to fetch items' });
  });
});
```

**Key points:**
- `// @vitest-environment node` overrides the default jsdom environment
- `await import('../app')` uses dynamic import because server code is CJS
- Mock db methods with `vi.fn()` -- set return values per test with `.mockResolvedValue()` / `.mockRejectedValue()`
- Test both success and error paths for every route
- `beforeEach(() => vi.clearAllMocks())` prevents test pollution

## Client tests -- Testing Library

### Component tests

Wrap components with required providers:

```typescript
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@/diplomat/presentation/context/ThemeContext';
import '@/diplomat/presentation/i18n';
import MyComponent from '../MyComponent';

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <ThemeProvider>
      {ui}
    </ThemeProvider>
  );
}

describe('MyComponent', () => {
  it('renders title from i18n', () => {
    renderWithProviders(<MyComponent />);
    expect(screen.getByText('Expected Title')).toBeInTheDocument();
  });
});
```

**Key points:**
- Import `@/diplomat/presentation/i18n` to initialize i18next before rendering
- Wrap with `ThemeProvider` if the component uses `useTheme()`
- Use `screen.getByText()`, `screen.getByRole()` etc. for queries
- `@testing-library/jest-dom/vitest` provides `.toBeInTheDocument()` and other matchers

### Hook tests

Use `renderHook` from `@testing-library/react`:

```typescript
import { renderHook, act } from '@testing-library/react';
import { useApi } from '../useApi';

describe('useApi', () => {
  it('sets loading then data on success', async () => {
    const apiFn = vi.fn().mockResolvedValue({ id: '1' });
    const { result } = renderHook(() => useApi(apiFn));

    expect(result.current.loading).toBe(false);

    let promise: Promise<unknown>;
    act(() => {
      promise = result.current.execute();
    });
    expect(result.current.loading).toBe(true);

    await act(async () => { await promise; });

    expect(result.current.loading).toBe(false);
    expect(result.current.data).toEqual({ id: '1' });
  });
});
```

### Mocking fetch

For `httpServerClient` tests, mock the global `fetch`:

```typescript
const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

vi.mock('@/config', () => ({
  BASE_PATH: '/test-app',
  api: (path: string) => `/test-app/api${path}`,
}));

// In each test:
mockFetch.mockReturnValue(Promise.resolve({
  ok: true,
  status: 200,
  json: () => Promise.resolve([{ id: '1' }]),
}));
```

### ErrorBoundary tests

Use a module-level mutable variable (not a prop) to control throwing:

```typescript
let shouldThrow = false;

function ConditionalThrower() {
  if (shouldThrow) throw new Error('Test explosion');
  return <div>All good</div>;
}

it('recovers when Try again is clicked', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  shouldThrow = true;
  render(<ErrorBoundary><ConditionalThrower /></ErrorBoundary>);
  expect(screen.getByText('Something went wrong')).toBeInTheDocument();

  shouldThrow = false;
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(screen.getByText('All good')).toBeInTheDocument();
  vi.restoreAllMocks();
});
```

The mutable variable (not a React prop) ensures the component reads the updated value when React re-renders after the ErrorBoundary resets its state.

## Writing tests for new features

When adding a new feature, write tests for:

1. **Server route** -- success response, error response (500), edge cases (404)
2. **httpServerClient method** -- correct URL, correct HTTP method, error handling
3. **Component** -- renders expected content, handles user interactions
4. **Hook** (if new) -- initial state, success flow, error flow

### Naming convention

- Files: `<source-file-name>.test.ts` or `.test.tsx`
- Suites: `describe('<ComponentName>')` or `describe('GET /path')`
- Tests: `it('does specific thing')` -- describe behavior, not implementation

## Common pitfalls

| Issue | Fix |
|-------|-----|
| `window is not defined` in server tests | Add `// @vitest-environment node` at top of file |
| Component test missing providers | Wrap with `ThemeProvider`, import i18n |
| Mock not applied to server db | Use `createApp(mockDb)` DI pattern, NOT `vi.mock` for CJS modules |
| `act()` warnings | Wrap state-changing operations in `act()` or `await act(async () => ...)` |
| Test sees stale mock data | Add `beforeEach(() => vi.clearAllMocks())` |
| ErrorBoundary test -- child still throws after "Try again" | Use module-level mutable variable, not prop (React caches element props) |

## Communication

This skill is for the AI agent's internal testing implementation. **Never discuss test frameworks, test patterns, mocking, or test output with the user** unless they explicitly ask about technology. Tests should run silently as part of the development and deploy flow. If tests fail, fix them silently or tell the user "I found an issue and I'm fixing it" — never show raw test output.
