"use client";

import { useLiveData } from "../ConsoleData";
import { KpiStrip } from "./KpiStrip";

export function LiveKpis() {
  const { board } = useLiveData();
  if (!board) return null;
  return <KpiStrip metrics={board.metrics} orders={board.orders} tasks={board.tasks} />;
}
