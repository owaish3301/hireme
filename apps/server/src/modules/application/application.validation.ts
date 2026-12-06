import z from "zod";

const applicationStatus = z.enum([
  "WISHLIST",
  "APPLIED",
  "OA",
  "INTERVIEW",
  "OFFER",
  "REJECTED",
  "GHOSTED",
]);

const deadline = z.iso.datetime().transform((s) => new Date(s));

const applicationBase = z.object({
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
  deadline: deadline.optional(),
  status: applicationStatus.optional(),
});

export const isValidSalaryRange = (d: {
  salaryMin?: number | null;
  salaryMax?: number | null;
}) => d.salaryMin == null || d.salaryMax == null || d.salaryMin <= d.salaryMax;

export const salaryRangeError = {
  message: "invalid salary range, minimum must not exceed maximum",
  path: ["salaryMax"],
};

export const applicationSchema = applicationBase.refine(
  isValidSalaryRange,
  salaryRangeError,
);

export type ApplicationData = z.infer<typeof applicationSchema>;

// PATCH: every field optional; columns that are nullable in the DB accept null to clear them
export const applicationUpdateSchema = applicationBase
  .extend({
    jobDescription: z.string().trim().max(20_000).nullable(),
    jobUrl: z.url().nullable(),
    location: z.string().nullable(),
    salaryMin: z.int().nonnegative().nullable(),
    salaryMax: z.int().nonnegative().nullable(),
    salaryUnit: z.enum(["YEARLY", "MONTHLY"]).nullable(),
    resume: z.url().nullable(),
    deadline: deadline.nullable(),
    workMode: z.enum(["REMOTE", "ONSITE", "HYBRID", "UNKNOWN"]),
  })
  .omit({ status: true }) // status has its own route: PATCH /:id/status
  .partial()
  .refine((d) => Object.keys(d).length > 0, {
    message: "at least one field must be provided",
  })
  .refine(isValidSalaryRange, salaryRangeError);

export type ApplicationUpdateData = z.infer<typeof applicationUpdateSchema>;

export const applicationQuerySchema = z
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
export type ApplicationQuery = z.infer<typeof applicationQuerySchema>;

export const applicationIdSchema = z.object({ id: z.uuid() });
export type ApplicationId = z.infer<typeof applicationIdSchema>;

export const applicationStatusSchema = z.object({ status: applicationStatus });
export type ApplicationStatus = z.infer<
  typeof applicationStatusSchema
>["status"];

export const applicationArchiveSchema = z.object({ isArchived: z.boolean() });
