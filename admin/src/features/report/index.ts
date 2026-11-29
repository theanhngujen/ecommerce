// Reports (spec M7): revenue, collections, stock, vouchers, cancellations and refunds, returns; exceptions board.
export { reportRoutes } from './routes.ts'
export { default as ExceptionsPanel } from './components/ExceptionsPanel.vue'
// The chatbot report reuses the report period (query string) and its formatting.
export { formatReportPeriod, formatReportRate, useReportPeriod } from './composables/useReportPeriod.ts'
