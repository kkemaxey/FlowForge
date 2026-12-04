import { PageHeader } from "@/components/portal/Wireframe";
import { OrderDetail } from "@/app/console/orders/OrderDetail";
import { shortId } from "@/lib/shortId";
import { DEMO_WAREHOUSE as warehouse } from "@/mocks/demoWarehouse";

export default async function OrderDetailPage({ params }: PageProps<"/orders/[orderId]">) {
  const { orderId } = await params;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={`Order #${shortId(orderId)}`} subtitle={warehouse.name} />
      <OrderDetail orderId={orderId} />
    </div>
  );
}
