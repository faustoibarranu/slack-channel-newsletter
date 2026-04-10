# Pattern: Navigation Menus

Navigation uses **React Router**. Menu `onClick` calls `navigate(key)` to change routes. Use `useLocation` to derive the active menu key from the current URL path.

## Problem / Context

Navigation menus need to stay in sync with the current page state and provide visual feedback for the active section. Without proper key management, menus fail to highlight the correct item.

## When to Use

- Side navigation in dashboards
- Top navigation bars
- Hierarchical navigation with nested items

## When NOT to Use

- Single-level navigation (simpler solutions exist)
- Navigation that changes based on user actions
- Context menus (use Dropdown instead)

## AntD Components Involved

- `Menu` - Main navigation component
- `Menu.Item` / `Menu.SubMenu` - Navigation items
- `Badge` - For notification counts

## React Implementation Notes

### React Router Navigation Pattern

```tsx
import { useNavigate, useLocation } from 'react-router-dom';

function Navigation() {
  const navigate = useNavigate();
  const location = useLocation();
  const selectedKeys = [location.pathname.replace(/^\//, '') || 'dashboard'];

  return (
    <Menu
      selectedKeys={selectedKeys}
      onClick={({ key }) => navigate(key)}
      items={menuItems}
    />
  );
}
```

### Nested Menu Structure

```tsx
const items: MenuItem[] = [
  {
    key: 'dashboard',
    icon: <DashboardOutlined />,
    label: 'Dashboard',
  },
  {
    key: 'users',
    icon: <UserOutlined />,
    label: 'Users',
    children: [
      { key: 'users/list', label: 'All Users' },
      { key: 'users/roles', label: 'Roles' },
    ],
  },
];
```

### Open Keys Management

```tsx
const [openKeys, setOpenKeys] = useState<string[]>([]);

useEffect(() => {
  if (currentPage.startsWith('users')) {
    setOpenKeys(['users']);
  }
}, [currentPage]);
```

## Accessibility / Keyboard

- Menu has proper `role="menu"` attributes
- Arrow keys navigate between items
- Enter/Space activates items
- Escape closes submenus

## Do / Don't

**Do:**
- Keep menu depth to 2 levels maximum
- Use consistent icon sizing
- Highlight parent when child is active
- Persist open state in component state

**Don't:**
- Use state-based page switching — use React Router routes instead
- Mix navigation patterns (top + side inconsistently)
- Use click to expand on hover menus
- Put actions (buttons) inside menu items

## Minimal Code Snippet

```tsx
import { Menu } from 'antd';
import { DashboardOutlined, UserOutlined } from '@ant-design/icons';
import { useState } from 'react';

type PageKey = 'dashboard' | 'users' | 'users/new';

function NavigationMenu({ currentPage, onNavigate }: {
  currentPage: PageKey;
  onNavigate: (page: PageKey) => void;
}) {
  const items = [
    { key: 'dashboard', icon: <DashboardOutlined />, label: 'Dashboard' },
    {
      key: 'users',
      icon: <UserOutlined />,
      label: 'Users',
      children: [
        { key: 'users', label: 'List' },
        { key: 'users/new', label: 'Create' },
      ]
    },
  ];

  return (
    <Menu
      mode="inline"
      selectedKeys={[currentPage]}
      defaultOpenKeys={['users']}
      items={items}
      onClick={({ key }) => onNavigate(key as PageKey)}
    />
  );
}
```
