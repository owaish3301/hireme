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

export const applicationQuery = z.object({
  page: z.coerce.number().int().nonnegative().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().optional(),
  workMode: z.enum(["REMOTE", "ONSITE", "HYBRID", "UNKNOWN"]).optional(),
  deadlineBefore: z.iso
    .datetime()
    .transform((s) => new Date(s))
    .optional(),
  deadlineAfter: z.iso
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
  isArchived: z.stringbool().default(false),
  orderBy: z
    .enum(["createdAt", "updatedAt", "deadline", "salaryMax", "company"])
    .default("createdAt"),
  sort: z.enum(["asc", "desc"]).default("desc"),
});
export type ApplicationQuery = z.infer<typeof applicationQuery>;
