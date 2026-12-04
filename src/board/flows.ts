import type { FlowItem } from 'proto-shell';

export const USE_CASES: FlowItem[] = [
  { title: 'USE CASE 0 · Triage many stores at once', hint: 'Country Monitor: KPI strip → store ranking → drill-in → alerts', presetIds: ['monitoring'] },
  { title: 'USE CASE 1 · Read the live state in one glance', hint: 'Stage counts → Needs attention (returns) → People right now', presetIds: ['default'] },
  { title: 'USE CASE 2 · Find who needs a conversation', hint: 'Picker team, sortable by any column', presetIds: ['team-sorted'] },
  { title: 'USE CASE 3 · Pick a warehouse', hint: 'Warehouses, search by name or ID', presetIds: ['warehouses'] },
  { title: 'USE CASE 4 · Look up an order', hint: 'Order history: filters, rows per page, pages', presetIds: ['orders'] },
  { title: 'USE CASE 5 · Put cancelled stock back', hint: 'Needs attention or Cancellations → Return products', presetIds: ['cancellations'] },
];

export const EDGE_CASES: FlowItem[] = [
  { title: 'EDGE CASE 1 · No data yet', hint: 'Every empty state', presetIds: ['empty'] },
  { title: 'EDGE CASE 2 · Busy shift', hint: 'Late orders on top of the returns, work waiting in every stage', presetIds: ['spike'] },
  { title: 'EDGE CASE 3 · Idle store', hint: 'Nothing late, pickers waiting', presetIds: ['quiet'] },
  { title: 'EDGE CASE 4 · Store closed', hint: 'No live orders, everyone offline', presetIds: ['closed'] },
  { title: 'EDGE CASE 5 · Mock API delay or error', hint: 'Skeletons, then the shared error message', presetIds: ['slow', 'error'] },
];
