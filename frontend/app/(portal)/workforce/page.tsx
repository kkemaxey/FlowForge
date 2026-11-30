import { WorkforcePanel } from "@/app/console/workforce/WorkforcePanel";
import { PageHeader } from "@/components/portal/Wireframe";

export default function Page() {
  return (
    <div className="grid min-w-0 gap-4">
      <PageHeader title="Worker management" />
      <WorkforcePanel />
    </div>
  );
}
