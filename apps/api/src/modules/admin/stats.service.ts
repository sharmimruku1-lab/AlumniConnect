import { prisma } from '../../platform/prisma/client.js';
import { getAdminScope } from './adminScope.js';

// upcomingEvents is wired to a real count once the Events module exists
// (docs/MVP_ROADMAP.md) — kept at 0 rather than referencing a table that
// doesn't exist yet. Job posts aren't department-scoped in the schema (any
// alumnus can post regardless of department), so jobPosts is university-wide
// even for a DEPT_ADMIN's view — there's no natural department filter for it.
export async function getStats(adminUserId: string) {
  const scope = await getAdminScope(adminUserId);
  const profileWhere = {
    ...(scope.managedDepartment ? { department: scope.managedDepartment } : {}),
    user: { role: 'ALUMNI' as const }, // "Total Alumni" means alumni — admin accounts don't count
  };

  const [totalAlumni, activeUsers, jobPosts] = await Promise.all([
    prisma.alumniProfile.count({ where: profileWhere }),
    prisma.alumniProfile.count({
      where: { ...profileWhere, user: { role: 'ALUMNI', status: 'EMAIL_VERIFIED' } },
    }),
    prisma.jobPost.count(),
  ]);

  return { totalAlumni, activeUsers, jobPosts, upcomingEvents: 0 };
}
