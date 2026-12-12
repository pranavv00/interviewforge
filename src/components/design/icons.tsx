import {
  Bell,
  Boxes,
  BrainCircuit,
  Cog,
  Database,
  DatabaseZap,
  Gauge,
  Globe,
  HardDrive,
  KeyRound,
  Layers,
  ListOrdered,
  MonitorSmartphone,
  Network,
  Plug,
  Radio,
  Search,
  Server,
  Split,
  Waypoints,
  type LucideIcon,
} from "lucide-react";
import type { NodeKind } from "./kinds";

export const KIND_ICONS: Record<NodeKind, LucideIcon> = {
  client: MonitorSmartphone,
  dns: Globe,
  cdn: Network,
  lb: Split,
  gateway: Waypoints,
  ratelimiter: Gauge,
  auth: KeyRound,
  service: Server,
  worker: Cog,
  notify: Bell,
  external: Plug,
  cache: DatabaseZap,
  sql: Database,
  nosql: Boxes,
  blob: HardDrive,
  search: Search,
  queue: ListOrdered,
  stream: Radio,
  llm: BrainCircuit,
  vectordb: Layers,
};

export function KindIcon({ kind, className }: { kind: NodeKind; className?: string }) {
  const Icon = KIND_ICONS[kind];
  return <Icon className={className} aria-hidden="true" />;
}
