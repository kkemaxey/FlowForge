import { LiveBoard } from "@/app/console/live-board/LiveBoard";
import { PageHeader } from "@/components/portal/Wireframe";

export default function Page() {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-4">
      <PageHeader title="Operations console" />
      <LiveBoard />
    </div>
  );
}
