import { z } from "zod";

export const endUserRoleEnum = z.enum(["buyer", "seller", "renter", "landlord"]);
export type EndUserRole = z.infer<typeof endUserRoleEnum>;

export const PAID_ROLES: ReadonlyArray<EndUserRole> = ["seller", "landlord"];
export const FREE_ROLES: ReadonlyArray<EndUserRole> = ["buyer", "renter"];

export function isPaidRole(role: EndUserRole): boolean {
  return PAID_ROLES.includes(role);
}
