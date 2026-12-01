'use client';

import { FlowForgeColors } from '@/lib/colors';

export default function ColorPalettePage() {
  return (
    <div className="min-h-screen bg-zinc-50 p-8 dark:bg-zinc-900">
      <div className="mx-auto max-w-6xl">
        <h1 className="text-4xl font-bold text-zinc-900 dark:text-zinc-100 mb-2">FlowForge Color Palette</h1>
        <p className="text-lg text-zinc-600 dark:text-zinc-400 mb-8">
          Professional warehouse execution colors designed for clarity and accessibility
        </p>

        {/* Primary Colors */}
        <section className="mb-12">
          <h2 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-100 mb-4">Primary - Trust & Efficiency</h2>
          <div className="grid grid-cols-5 gap-4 md:grid-cols-10">
            {Object.entries(FlowForgeColors.primary).map(([key, value]) => (
              <div key={key} className="text-center">
                <div
                  className="h-20 rounded-lg border border-zinc-200 dark:border-zinc-700 mb-2"
                  style={{ backgroundColor: value }}
                />
                <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">{key}</p>
                <p className="text-xs text-zinc-500 dark:text-zinc-500">{value}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Secondary Colors */}
        <section className="mb-12">
          <h2 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-100 mb-4">Secondary - Warnings & Alerts</h2>
          <div className="grid grid-cols-5 gap-4 md:grid-cols-10">
            {Object.entries(FlowForgeColors.secondary).map(([key, value]) => (
              <div key={key} className="text-center">
                <div
                  className="h-20 rounded-lg border border-zinc-200 dark:border-zinc-700 mb-2"
                  style={{ backgroundColor: value }}
                />
                <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">{key}</p>
                <p className="text-xs text-zinc-500 dark:text-zinc-500">{value}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Success Colors */}
        <section className="mb-12">
          <h2 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-100 mb-4">Success - Completion & Availability</h2>
          <div className="grid grid-cols-5 gap-4 md:grid-cols-10">
            {Object.entries(FlowForgeColors.success).map(([key, value]) => (
              <div key={key} className="text-center">
                <div
                  className="h-20 rounded-lg border border-zinc-200 dark:border-zinc-700 mb-2"
                  style={{ backgroundColor: value }}
                />
                <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">{key}</p>
                <p className="text-xs text-zinc-500 dark:text-zinc-500">{value}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Danger Colors */}
        <section className="mb-12">
          <h2 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-100 mb-4">Danger - Errors & Critical Issues</h2>
          <div className="grid grid-cols-5 gap-4 md:grid-cols-10">
            {Object.entries(FlowForgeColors.danger).map(([key, value]) => (
              <div key={key} className="text-center">
                <div
                  className="h-20 rounded-lg border border-zinc-200 dark:border-zinc-700 mb-2"
                  style={{ backgroundColor: value }}
                />
                <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">{key}</p>
                <p className="text-xs text-zinc-500 dark:text-zinc-500">{value}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Status Colors */}
        <section className="mb-12">
          <h2 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-100 mb-4">Status Indicators</h2>
          <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
            {Object.entries(FlowForgeColors.status).map(([status, color]) => (
              <div key={status} className="p-4 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800">
                <div
                  className="h-12 rounded-lg mb-3 border border-zinc-200 dark:border-zinc-700"
                  style={{ backgroundColor: color }}
                />
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 capitalize">{status}</p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">{color}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Task Status Colors */}
        <section className="mb-12">
          <h2 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-100 mb-4">Task Status Colors</h2>
          <div className="grid grid-cols-2 gap-6 md:grid-cols-6">
            {Object.entries(FlowForgeColors.taskStatus).map(([status, color]) => (
              <div key={status} className="p-4 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800">
                <div
                  className="h-12 rounded-lg mb-3 border border-zinc-200 dark:border-zinc-700"
                  style={{ backgroundColor: color }}
                />
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 capitalize">{status.replace(/([A-Z])/g, ' $1')}</p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">{color}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Usage Guide */}
        <section className="mt-16 pt-8 border-t border-zinc-200 dark:border-zinc-800">
          <h2 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-100 mb-4">Usage Guide</h2>
          <div className="space-y-6">
            <div className="p-6 rounded-lg bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800">
              <h3 className="text-lg font-semibold text-blue-900 dark:text-blue-100 mb-2">Primary (Blue)</h3>
              <p className="text-blue-800 dark:text-blue-200">Use for buttons, active states, links, navigation highlights, and primary actions. Represents trust and efficiency.</p>
            </div>

            <div className="p-6 rounded-lg bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800">
              <h3 className="text-lg font-semibold text-amber-900 dark:text-amber-100 mb-2">Secondary (Amber)</h3>
              <p className="text-amber-800 dark:text-amber-200">Use for warnings, non-critical alerts, loading states, and attention-grabbing elements that aren&apos;t primary.</p>
            </div>

            <div className="p-6 rounded-lg bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800">
              <h3 className="text-lg font-semibold text-green-900 dark:text-green-100 mb-2">Success (Green)</h3>
              <p className="text-green-800 dark:text-green-200">Use for completed tasks, available workers, positive status indicators, and successful operations.</p>
            </div>

            <div className="p-6 rounded-lg bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800">
              <h3 className="text-lg font-semibold text-red-900 dark:text-red-100 mb-2">Danger (Red)</h3>
              <p className="text-red-800 dark:text-red-200">Use for critical errors, exceptions, offline status, and dangerous actions that require attention.</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
