"use client";

import OrderTable from "@/components/dashboard/OrderTable";

export default function CancelledPage() {
  return <OrderTable title="Cancelled Orders" filterStatus="Cancelled" />;
}
