import { z } from "zod";

export const getTimeSchema = z.object({
    timezone: z.string().optional(),
});

export type GetTimeInput = z.infer<typeof getTimeSchema>;
export type GetTimeOutput = {
    time: string;
};