import { Annotation, PageHeader } from "@/components/portal/Wireframe";
import { LiveKpis } from "@/app/console/live-board/LiveKpis";
import { ThroughputChart } from "@/app/console/live-board/ThroughputChart";
import { DEMO_WAREHOUSE as warehouse } from "@/mocks/demoWarehouse";

export default function MetricsPage() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Metrics" subtitle={warehouse.name} />
      <LiveKpis />
      <ThroughputChart />
      <Annotation
        notes={{
          rules: [
            "Throughput is units completed per minute over the last 30 minutes, from GET /events/metrics/throughput.",
            "The current minute is still filling, so it is drawn hollow.",
            "The summary line and data table carry the same numbers as the chart.",
          ],
          supervisor: "Views all metrics.",
          admin: "Same as supervisor.",
        }}
      />
    </div>
  );
}
