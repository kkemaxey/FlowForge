import { ThroughputChart } from "@/app/console/live-board/ThroughputChart";
import { PageHeader } from "@/components/portal/Wireframe";

export default function Page() {
  return (
    <div className="grid min-w-0 gap-4">
      <PageHeader title="Metrics" />
      <ThroughputChart />
    </div>
  );
}
