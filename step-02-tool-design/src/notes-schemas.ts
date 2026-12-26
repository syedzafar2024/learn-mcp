import { z } from "zod";

// Reusable note schema - validates stored KV records and defines tool output shape
export const noteSchema = z.object({
    id: z.string().uuid(),
    title: z.string().min(1).max(100),
    content: z.string().min(1).max(2000),
    createdAt: z.string().datetime(),
});

export type Note = z.infer<typeof noteSchema>;

export const listNotesSchema = z.object({
    cursor: z.string().optional(),
    limit: z.number().int().min(1).max(50).default(20),
}).refine((data) => data.limit >= 1 && data.limit <= 50, {
    message: "Limit must be between 1 and 50",
    path: ["limit"],
});

export type ListNotesInput = z.infer<typeof listNotesSchema>;

export const listNotesOutputSchema = z.object({
    notes: z.array(noteSchema),
    nextCursor: z.union([z.string(), z.null()]),
});

export type ListNotesOutput = z.infer<typeof listNotesOutputSchema>;

export const getNoteSchema = z.object({
    noteId: z.string().uuid(),
});

export type GetNoteInput = z.infer<typeof getNoteSchema>;

export const getNoteOutputSchema = z.object({
    note: noteSchema,
});

export type GetNoteOutput = z.infer<typeof getNoteOutputSchema>;

export const createNoteSchema = z.object({
    title: z.string().min(1).max(100),
    content: z.string().min(1).max(2000),
});

export type CreateNoteInput = z.infer<typeof createNoteSchema>;

export const createNoteOutputSchema = z.object({
    note: noteSchema,
});

export type CreateNoteOutput = z.infer<typeof createNoteOutputSchema>;

export const deleteNoteSchema = z.object({
    noteId: z.string().uuid(),
});

export type DeleteNoteInput = z.infer<typeof deleteNoteSchema>;

export const deleteNoteOutputSchema = z.object({
    success: z.boolean(),
    message: z.string(),
});

export type DeleteNoteOutput = z.infer<typeof deleteNoteOutputSchema>;
