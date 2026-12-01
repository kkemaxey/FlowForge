"use client";

import { useState } from "react";

import { Alert, Badge, Button, Card, LoadingSpinner, SkeletonLoader, TextField } from "@/components/ui";

/**
 * Component showcase and documentation page.
 * Shows all UI components with examples and states.
 * Not part of the main app navigation - for development reference only.
 */
export default function ComponentShowcasePage() {
  const [loading, setLoading] = useState(false);
  const [dismissedAlert, setDismissedAlert] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const [inputError, setInputError] = useState("");

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInputValue(value);
    setInputError(value.length < 3 ? "Must be at least 3 characters" : "");
  };

  return (
    <main className="space-y-8 p-4 sm:p-6 lg:p-8">
      <section>
        <h1 className="mb-4 text-3xl font-bold">UI Component Kit Showcase</h1>
        <p className="text-zinc-600 dark:text-zinc-400">Reference documentation for all reusable components. Not part of the production app.</p>
      </section>

      {/* Buttons */}
      <Card title="Buttons" subtitle="Interactive button component with variants and states">
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button>Primary Button</Button>
            <Button variant="secondary">Secondary Button</Button>
            <Button variant="danger">Danger Button</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm">Small</Button>
            <Button size="md">Medium</Button>
            <Button size="lg">Large</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button disabled>Disabled</Button>
            <Button isLoading>Loading State</Button>
            <Button fullWidth>Full Width Button</Button>
          </div>
        </div>
      </Card>

      {/* Text Fields */}
      <Card title="Text Fields" subtitle="Input component with labels, errors, and hints">
        <div className="space-y-4">
          <TextField label="Email Address" placeholder="user@example.com" type="email" hint="We'll never share your email." />
          <TextField
            label="Username"
            placeholder="Enter username"
            value={inputValue}
            onChange={handleInputChange}
            error={inputError}
          />
          <TextField label="Disabled Field" placeholder="Cannot edit" disabled />
        </div>
      </Card>

      {/* Alerts */}
      <Card title="Alerts" subtitle="Alert/notification component with different variants">
        <div className="space-y-3">
          {!dismissedAlert && (
            <Alert variant="error" title="Error" onDismiss={() => setDismissedAlert(true)}>
              Something went wrong. Please try again or contact support.
            </Alert>
          )}
          <Alert variant="warning" title="Warning">
            This action may have unintended consequences.
          </Alert>
          <Alert variant="success" title="Success">
            Your changes have been saved successfully.
          </Alert>
          <Alert variant="info">
            New features are available. <a href="#" className="font-semibold underline">Learn more.</a>
          </Alert>
        </div>
      </Card>

      {/* Badges */}
      <Card title="Badges" subtitle="Status badge component for displaying tags and labels">
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Badge>Default</Badge>
            <Badge variant="success">Success</Badge>
            <Badge variant="warning">Warning</Badge>
            <Badge variant="error">Error</Badge>
            <Badge variant="info">Info</Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge size="sm">Small Badge</Badge>
            <Badge size="md">Medium Badge</Badge>
          </div>
        </div>
      </Card>

      {/* Loading States */}
      <Card title="Loading Spinner" subtitle="Animated spinner for async operations">
        <div className="flex items-center gap-6">
          <div className="flex flex-col items-center gap-2">
            <LoadingSpinner size="sm" />
            <p className="text-xs text-zinc-600 dark:text-zinc-400">Small</p>
          </div>
          <div className="flex flex-col items-center gap-2">
            <LoadingSpinner size="md" />
            <p className="text-xs text-zinc-600 dark:text-zinc-400">Medium</p>
          </div>
          <div className="flex flex-col items-center gap-2">
            <LoadingSpinner size="lg" />
            <p className="text-xs text-zinc-600 dark:text-zinc-400">Large</p>
          </div>
        </div>
      </Card>

      {/* Skeleton Loader */}
      <Card title="Skeleton Loaders" subtitle="Placeholder components for loading states">
        <div className="space-y-6">
          <div>
            <p className="mb-3 text-sm font-medium text-zinc-600 dark:text-zinc-400">Line type (3 lines):</p>
            <SkeletonLoader type="line" count={3} />
          </div>
          <div>
            <p className="mb-3 text-sm font-medium text-zinc-600 dark:text-zinc-400">Card type (with 4 content lines):</p>
            <SkeletonLoader type="card" count={4} />
          </div>
        </div>
      </Card>

      {/* Button with Loading Demo */}
      <Card title="Interactive Demo" subtitle="Button with loading state toggle">
        <div className="space-y-3">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">Click to toggle loading state:</p>
          <Button isLoading={loading} onClick={() => setLoading(!loading)}>
            {loading ? "Loading..." : "Toggle Loading"}
          </Button>
        </div>
      </Card>

      {/* Info Section */}
      <Card title="Usage Guidelines" subtitle="Best practices for component usage">
        <div className="space-y-3 text-sm">
          <div>
            <h4 className="font-semibold">Buttons</h4>
            <p className="text-zinc-600 dark:text-zinc-400">Use primary for main actions, secondary for alternatives, danger for destructive actions.</p>
          </div>
          <div>
            <h4 className="font-semibold">Text Fields</h4>
            <p className="text-zinc-600 dark:text-zinc-400">Always provide labels. Use error prop to show validation errors. Hint for helpful context.</p>
          </div>
          <div>
            <h4 className="font-semibold">Alerts</h4>
            <p className="text-zinc-600 dark:text-zinc-400">Use for important messages. Make dismissible when appropriate. Never stack more than 2 alerts.</p>
          </div>
          <div>
            <h4 className="font-semibold">Badges</h4>
            <p className="text-zinc-600 dark:text-zinc-400">Use for status indicators (open, assigned, completed) and tags. Variants map to semantic meaning.</p>
          </div>
        </div>
      </Card>
    </main>
  );
}
