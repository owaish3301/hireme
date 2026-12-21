import type {
  ApplicationRecord,
  ApplicationSalaryUnit,
  ApplicationStatus,
  ListApplicationsParams,
} from "@repo/api/application";
import type { ApiSuccess } from "@repo/api/response";
import { api } from "@/lib/api";

export type {
  ApplicationRecord,
  ApplicationSalaryUnit,
  ApplicationStatus,
  ListApplicationsParams,
};

export async function fetchApplications(
  params: ListApplicationsParams = {},
): Promise<ApplicationRecord[]> {
  const res = await api.get<ApiSuccess<{ applications: ApplicationRecord[] }>>(
    "/applications",
    { params },
  );
  return res.data.data.applications;
}

export async function updateApplicationStatus({
  id,
  status,
}: {
  id: string;
  status: ApplicationStatus;
}): Promise<ApplicationRecord> {
  const res = await api.patch<ApiSuccess<{ application: ApplicationRecord }>>(
    `/applications/${id}/status`,
    { status },
  );
  return res.data.data.application;
}

function formatCompactMoney(amount: number): string {
  if (amount >= 1000) {
    const k = amount / 1000;
    return `$${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return `$${amount}`;
}

export function formatSalary(
  min: number | null,
  max: number | null,
  unit: ApplicationSalaryUnit | null,
): string | null {
  if (min == null && max == null) return null;
  const suffix = unit === "MONTHLY" ? "/mo" : "";
  if (min != null && max != null) {
    if (min === max) return `${formatCompactMoney(min)}${suffix}`;
    return `${formatCompactMoney(min)}–${formatCompactMoney(max)}${suffix}`;
  }
  if (min != null) return `${formatCompactMoney(min)}+${suffix}`;
  return `Up to ${formatCompactMoney(max!)}${suffix}`;
}

export function formatDeadline(deadline: string | null): string | null {
  if (!deadline) return null;
  const date = new Date(deadline);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}
