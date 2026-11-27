import { ValidationError } from '../../platform/errors/AppError.js';
import { prisma } from '../../platform/prisma/client.js';

/** Exact-name lookup; the register dropdown and admin pickers only ever offer names from this table. */
export function findDepartment(universityId: string, name: string) {
  return prisma.department.findUnique({ where: { universityId_name: { universityId, name } } });
}

export async function assertDepartmentExists(universityId: string, name: string) {
  if (!(await findDepartment(universityId, name))) {
    throw new ValidationError(`"${name}" is not a department of this university`);
  }
}
