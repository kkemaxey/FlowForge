import { LiveGridMap } from "@/app/console/grid-map/LiveGridMap";
import { ConsoleDataProvider } from "@/app/console/ConsoleData";
import { PageHeader } from "@/components/portal/Wireframe";

export default function Page() {
  return (
    <div className="grid min-w-0 gap-4">
      <PageHeader title="Warehouse floor" />
      <ConsoleDataProvider>
        <LiveGridMap />
      </ConsoleDataProvider>
    </div>
  );
}
