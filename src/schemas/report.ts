import { z } from "zod";

const format = z.enum(["json", "csv"]).default("json");

// reports about current stock have no date range
export const stockReportSchema = z.object({
    warehouseId: z.string().optional(),
    format,
});

export type StockReportFilters = z.infer<typeof stockReportSchema>;

// reports about activity over time
export const periodReportSchema = z.object({
    startDate: z.iso.date().optional(),
    endDate: z.iso.date().optional(),
    warehouseId: z.string().optional(),
    format,
});

export type PeriodReportFilters = z.infer<typeof periodReportSchema>;