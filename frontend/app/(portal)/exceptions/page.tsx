import { Card } from "@/components/ui/Card";
import { Annotation, PageHeader } from "@/components/portal/Wireframe";
import { ExceptionsTable } from "@/app/console/exceptions/ExceptionsTable";
import { DEMO_WAREHOUSE as warehouse } from "@/mocks/demoWarehouse";

export default function ExceptionsPage() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Exceptions" subtitle={warehouse.name} />
      <Card title="Stockouts, jams and workers down">
        <ExceptionsTable />
      </Card>
      <Annotation
        notes={{
          rules: [
            "Newest first, from GET /exceptions, refreshed with the rest of the portal every 5 s.",
            "A stockout or jam reroutes the task to the nearest bin that can cover it; if none can, the task waits for a supervisor.",
            "A worker going down sends the task back to the queue.",
          ],
          supervisor: "Views exceptions; resolves stuck tasks by reassigning them on the console.",
          admin: "Same as supervisor.",
        }}
      />
    </div>
  );
}
