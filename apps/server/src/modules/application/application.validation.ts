import z from "zod";

export const applicationSchema = z
  .object({
    jobDescription: z.string().trim().max(20_000).optional(),
    company: z.string().trim().min(1),
    role: z.string().trim().min(1),
    jobUrl: z.url().optional(),
    location: z.string().optional(),
    workMode: z.enum(["REMOTE", "ONSITE", "HYBRID", "UNKNOWN"]).optional(),
    salaryMin: z.int().nonnegative().optional(),
    salaryMax: z.int().nonnegative().optional(),
    salaryUnit: z.enum(["YEARLY", "MONTHLY"]).optional(),
    resume: z.url().optional(),
    deadline: z.iso
      .datetime()
      .transform((s) => new Date(s))
      .optional(),
    status: z
      .enum([
        "WISHLIST",
        "APPLIED",
        "OA",
        "INTERVIEW",
        "OFFER",
        "REJECTED",
        "GHOSTED",
      ])
      .optional(),
  })
  .refine(
    (d) =>
      d.salaryMin == null || d.salaryMax == null || d.salaryMin <= d.salaryMax,
    {
      message: "invalid salary range, minimum must not exceed maximum",
      path: ["salaryMax"],
    },
  );

export type ApplicationData = z.infer<typeof applicationSchema>;

export const applicationQuery = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    search: z
      .string()
      .trim()
      .transform((s) => s || undefined)
      .optional(),
    workMode: z.enum(["REMOTE", "ONSITE", "HYBRID", "UNKNOWN"]).optional(),
    // plain dates (YYYY-MM-DD), UTC. deadlineBefore is inclusive: the repository
    // filters deadline < start of the next day.
    deadlineBefore: z.iso
      .date()
      .transform((s) => new Date(`${s}T00:00:00Z`))
      .optional(),
    deadlineAfter: z.iso
      .date()
      .transform((s) => new Date(`${s}T00:00:00Z`))
      .optional(),
    status: z
      .enum([
        "WISHLIST",
        "APPLIED",
        "OA",
        "INTERVIEW",
        "OFFER",
        "REJECTED",
        "GHOSTED",
      ])
      .optional(),
    isArchived: z.stringbool().default(false),
    orderBy: z
      .enum(["createdAt", "updatedAt", "deadline", "salaryMax", "company"])
      .default("createdAt"),
    sort: z.enum(["asc", "desc"]).default("desc"),
  })
  .refine(
    (q) =>
      !q.deadlineAfter ||
      !q.deadlineBefore ||
      q.deadlineAfter <= q.deadlineBefore,
    {
      message: "deadlineBefore must be on or after deadlineAfter",
      path: ["deadlineBefore"],
    },
  );
export type ApplicationQuery = z.infer<typeof applicationQuery>;

export const applicationIdParam = z.object({ id: z.uuid() });
export type ApplicationIdParam = z.infer<typeof applicationIdParam>;
