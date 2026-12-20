import { z } from "zod";

export const greetSchema = z.object({
    name: z.string(),
});

export type GreetInput = z.infer<typeof greetSchema>;
export type GreetOutput = {
    reply: string;
};