import * as z from 'zod';

const mongoIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, {
  message: 'Must be a valid MongoDB ID',
});

export const askQuestionSchema = z.object({
  author: mongoIdSchema,
  title: z.string().nonempty({message: 'Title is required'}),
  problem_description: z
    .string()
    .nonempty({message: 'Problem description is required'}),
  solution_tried: z.string().nonempty({message: 'Solution tried is required'}),
  module: z.string().optional(),
  github_repo: z.string().optional(),
  tags: z.array(mongoIdSchema).optional(),
});

export type AskQuestionInputType = z.infer<typeof askQuestionSchema>;
