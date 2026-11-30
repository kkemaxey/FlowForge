import Link from "next/link";
import { PageHeader } from "@/components/portal/Wireframe";
import { OrderDetails } from "./OrderDetails";

export default async function OrderDetailPage({ params }: PageProps<"/orders/[orderId]">) {
  const { orderId } = await params;
  return (
    <div className="grid gap-4">
      <Link className="text-sm underline" href="/console">Back to live board</Link>
      <PageHeader title={`Order #${orderId}`} />
      <OrderDetails key={orderId} id={orderId} />
    </div>
  );
}
