# UI Component Kit

A comprehensive set of reusable, accessible, and mobile-first UI components for FlowForge.

## Components

### Button
Interactive button component with multiple variants and states.

**Props:**
- `variant`: "primary" (default), "secondary", "danger"
- `size`: "sm", "md" (default), "lg"
- `isLoading`: Shows loading spinner and disables button
- `fullWidth`: Stretches button to fill container
- `disabled`: Standard disabled state

**Usage:**
```tsx
import { Button } from "@/components/ui";

<Button>Click me</Button>
<Button variant="danger" size="lg">Delete</Button>
<Button isLoading>Saving...</Button>
```

### TextField
Text input component with label, error state, and validation feedback.

**Props:**
- `label`: Optional label text
- `error`: Error message (shows red border and error text)
- `hint`: Helper text below the field
- `icon`: Optional ReactNode icon on the left
- `fullWidth`: Stretches to fill container (default true)
- Inherits all standard HTML input attributes

**Usage:**
```tsx
import { TextField } from "@/components/ui";

<TextField label="Email" type="email" error={error} hint="We'll never share your email" />
<TextField label="Search" icon={<SearchIcon />} />
```

### Alert
Notification/alert component for important messages.

**Props:**
- `variant`: "error", "warning", "success", "info" (default)
- `title`: Optional title
- `children`: Alert message content
- `onDismiss`: Optional callback when user dismisses

**Usage:**
```tsx
import { Alert } from "@/components/ui";

<Alert variant="error" title="Error" onDismiss={() => setError(null)}>
  Something went wrong. Try again or contact support.
</Alert>
```

### Badge
Status badge component for labels, tags, and status indicators.

**Props:**
- `variant`: "default", "success", "warning", "error", "info"
- `size`: "sm" (default), "md"

**Usage:**
```tsx
import { Badge } from "@/components/ui";

<Badge variant="success">Open</Badge>
<Badge variant="warning" size="md">In Progress</Badge>
```

### LoadingSpinner
Animated spinner for async operations.

**Props:**
- `size`: "sm", "md" (default), "lg"

**Usage:**
```tsx
import { LoadingSpinner } from "@/components/ui";

<LoadingSpinner />
<LoadingSpinner size="lg" />
```

### SkeletonLoader
Placeholder component for loading states.

**Props:**
- `type`: "line" (default), "card"
- `count`: Number of placeholder items (default 1)

**Usage:**
```tsx
import { SkeletonLoader } from "@/components/ui";

<SkeletonLoader type="line" count={3} />
<SkeletonLoader type="card" count={4} />
```

## Common Patterns

### Form with Validation
```tsx
"use client";
import { useState } from "react";
import { TextField, Button, Alert } from "@/components/ui";

export function MyForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setError("");
    if (!email.includes("@")) {
      setError("Please enter a valid email");
      return;
    }
    setLoading(true);
    try {
      await submitForm(email);
    } catch (err) {
      setError("Failed to submit");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {error && <Alert variant="error">{error}</Alert>}
      <TextField label="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <Button isLoading={loading} onClick={handleSubmit}>Submit</Button>
    </div>
  );
}
```

### Status List with Badges
```tsx
import { Badge } from "@/components/ui";

const tasks = [
  { id: 1, title: "Pick order #001", status: "in_progress" },
  { id: 2, title: "Pack order #002", status: "completed" },
  { id: 3, title: "Pick order #003", status: "open" },
];

const statusVariants = {
  open: "default",
  in_progress: "warning",
  completed: "success",
  error: "error",
};

export function TaskList() {
  return (
    <ul>
      {tasks.map((task) => (
        <li key={task.id} className="flex items-center justify-between p-2">
          <span>{task.title}</span>
          <Badge variant={statusVariants[task.status]}>{task.status}</Badge>
        </li>
      ))}
    </ul>
  );
}
```

### Async Data with Loading State
```tsx
import { useEffect, useState } from "react";
import { Card, SkeletonLoader, Alert } from "@/components/ui";

export function DataCard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchData()
      .then((result) => {
        setData(result);
        setError("");
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <SkeletonLoader type="card" count={3} />;

  return (
    <Card title="Data">
      {error && <Alert variant="error">{error}</Alert>}
      {data && <div>{/* render data */}</div>}
    </Card>
  );
}
```

## Styling & Tailwind

All components use Tailwind CSS with:
- **Mobile-first approach**: Base classes apply to mobile, breakpoints override for larger screens
- **Dark mode support**: Built-in dark: variants throughout
- **Focus states**: Keyboard navigation with `focus-visible:ring` for accessibility
- **Touch-friendly**: Minimum 44px touch targets on mobile

## Accessibility

- Buttons: Focus rings, disabled states, aria-labels for icons
- Text fields: Proper `<label>` elements with `htmlFor` binding, aria-labels for validation
- Alerts: `role="alert"` for screen readers
- Spinners: `role="status"` with aria-label
- Badges: Semantic color + text (never color-only)

## Component Showcase

Visit `/showcase` to see all components in action with different states and configurations.
