import { Controls } from "@/app/console/controls/Controls";
import { ConsoleDataProvider } from "@/app/console/ConsoleData";
import { PageHeader } from "@/components/portal/Wireframe";

export default async function Page({ searchParams }: PageProps<"/dispatch">) {
  const { task } = await searchParams;
  const initialTaskId = typeof task === "string" ? task : "";
  return (
    <div className="grid min-w-0 gap-4">
      <PageHeader title="Dispatch" />
      <ConsoleDataProvider>
        <Controls key={initialTaskId} initialTaskId={initialTaskId} />
      </ConsoleDataProvider>
    </div>
  );
}
