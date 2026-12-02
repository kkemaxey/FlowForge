import { Card } from "@/components/ui/Card";
import { Annotation, PageHeader } from "@/components/portal/Wireframe";
import { Controls } from "@/app/console/controls/Controls";
import { ExceptionsTable } from "@/app/console/exceptions/ExceptionsTable";
import { LiveGridMap } from "@/app/console/grid-map/LiveGridMap";
import { LiveBoard } from "@/app/console/live-board/LiveBoard";
import { WorkforcePanel } from "@/app/console/workforce/WorkforcePanel";
import { DEMO_WAREHOUSE as warehouse } from "@/mocks/demoWarehouse";

export default function ConsolePage() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Operations console" subtitle={warehouse.name} />
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          <LiveGridMap />
          <div className="grid gap-4 sm:grid-cols-2">
            <WorkforcePanel />
            <Controls />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <LiveBoard />
          <Card title="Open exceptions">
            <ExceptionsTable feed />
          </Card>
        </div>
      </div>
      <Annotation
        notes={{
          rules: [
            "Everything refreshes together every 5 s (paused while the tab is hidden) and keeps the last good data if a poll fails.",
            "On-time % = completed orders finished by due_at ÷ completed orders; a dash until one completes.",
            "Late orders are flagged with a red row and the word “late”, not color alone.",
          ],
          supervisor: "Views everything here; reassigns tasks, expedites orders, resolves stuck tasks.",
          admin: "Same as supervisor.",
        }}
      />
    </div>
  );
}
