import { prisma } from '../../platform/prisma/client.js';
import { getAdminScope } from './adminScope.js';

// jobPosts/upcomingEvents are wired to real counts once those modules exist
// later in the same build pass (docs/MVP_ROADMAP.md) — kept at 0 rather than
// referencing tables that don't exist yet.
export async function getStats(adminUserId: string) {
  const scope = await getAdminScope(adminUserId);
  const profileWhere = {
    ...(scope.managedDepartment ? { department: scope.managedDepartment } : {}),
    user: { role: 'ALUMNI' as const }, // "Total Alumni" means alumni — admin accounts don't count
  };

  const [totalAlumni, activeUsers] = await Promise.all([
    prisma.alumniProfile.count({ where: profileWhere }),
    prisma.alumniProfile.count({
      where: { ...profileWhere, user: { role: 'ALUMNI', status: 'EMAIL_VERIFIED' } },
    }),
  ]);

  return { totalAlumni, activeUsers, jobPosts: 0, upcomingEvents: 0 };
}
