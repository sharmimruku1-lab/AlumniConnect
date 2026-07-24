import { prisma } from '../../platform/prisma/client.js';
import { getAdminScope } from './adminScope.js';

// Neither job posts nor events are department-scoped in the schema (any
// alumnus can post/organize regardless of department), so both counts are
// university-wide even for a DEPT_ADMIN's view — there's no natural
// department filter for either.
export async function getStats(adminUserId: string) {
  const scope = await getAdminScope(adminUserId);
  const profileWhere = {
    ...(scope.managedDepartment ? { department: scope.managedDepartment } : {}),
    user: { role: 'ALUMNI' as const }, // "Total Alumni" means alumni — admin accounts don't count
  };

  const [totalAlumni, activeUsers, jobPosts, upcomingEvents] = await Promise.all([
    prisma.alumniProfile.count({ where: profileWhere }),
    prisma.alumniProfile.count({
      where: { ...profileWhere, user: { role: 'ALUMNI', status: 'EMAIL_VERIFIED' } },
    }),
    prisma.jobPost.count(),
    prisma.event.count({ where: { startAt: { gte: new Date() } } }),
  ]);

  return { totalAlumni, activeUsers, jobPosts, upcomingEvents };
}
