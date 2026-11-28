/**
 * Seeds demo data. The primary demo login (Amara Okafor) matches exactly
 * what apps/web/src/lib/mockData.ts already shows on the still-mock screens.
 * The other ~19 users reuse the same names/titles/avatars that
 * mockData.ts's Network/Admin mock screens already display, so once those
 * screens are rewired onto real data (see docs/planning/MVP_ROADMAP.md Stage 1), the
 * demo doesn't visibly change — it just becomes real.
 *
 * Every seeded user's password is DEMO_PASSWORD.
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const UNIVERSITY_NAME = 'Daffodil International University';
const EMAIL_DOMAIN = 'diu.edu.bd';
const DEMO_PASSWORD = 'Password123!';

function emailFor(fullName: string): string {
  return fullName.toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '') + `@${EMAIL_DOMAIN}`;
}

interface SeedUser {
  fullName: string;
  department: string;
  graduationYear: number;
  jobTitle: string;
  currentCompany: string;
  avatarImg: number;
  city?: string;
  country?: string;
  bio?: string;
}

// Names/titles/avatars reused verbatim from mockData.ts's mock Network,
// Requests, Connections, and Pending Verification lists.
const OTHER_USERS: SeedUser[] = [
  { fullName: 'Wei Chen', department: 'Business', graduationYear: 2019, jobTitle: 'Product Manager', currentCompany: 'Meta', avatarImg: 11, city: 'Menlo Park', country: 'USA' },
  { fullName: 'Fatima Al-Sayed', department: 'Design', graduationYear: 2021, jobTitle: 'UX Designer', currentCompany: 'Adobe', avatarImg: 25, city: 'San Jose', country: 'USA' },
  { fullName: 'Marcus Webb', department: 'Business', graduationYear: 2017, jobTitle: 'Founder', currentCompany: 'Loopline', avatarImg: 13, city: 'Dhaka', country: 'Bangladesh' },
  { fullName: 'Sofia Petrova', department: 'Computer Science', graduationYear: 2020, jobTitle: 'Data Scientist', currentCompany: 'Spotify', avatarImg: 44, city: 'Stockholm', country: 'Sweden' },
  { fullName: 'David Osei', department: 'Mechanical Eng.', graduationYear: 2020, jobTitle: 'Mechanical Engineer', currentCompany: 'Tesla', avatarImg: 15, city: 'Austin', country: 'USA' },
  { fullName: 'Hana Kobayashi', department: 'Computer Science', graduationYear: 2022, jobTitle: 'iOS Engineer', currentCompany: 'Stripe', avatarImg: 29, city: 'Tokyo', country: 'Japan' },
  { fullName: 'Leo Fernandez', department: 'Computer Science', graduationYear: 2020, jobTitle: 'Backend Engineer', currentCompany: 'Shopify', avatarImg: 53, city: 'Toronto', country: 'Canada' },
  { fullName: 'Grace Kim', department: 'Business', graduationYear: 2021, jobTitle: 'Marketing Lead', currentCompany: 'Notion', avatarImg: 48, city: 'Seoul', country: 'South Korea' },
  { fullName: 'Noah Bennett', department: 'Business', graduationYear: 2018, jobTitle: 'Consultant', currentCompany: 'McKinsey', avatarImg: 22, city: 'Dhaka', country: 'Bangladesh' },
  { fullName: 'Priya Ramanathan', department: 'Computer Science', graduationYear: 2020, jobTitle: 'Staff Engineer', currentCompany: 'Google', avatarImg: 47, city: 'Mountain View', country: 'USA', bio: 'Grateful for everything I learned at DIU. Happy to mentor anyone from our batch heading into big tech interviews.' },
  { fullName: 'Tariq Nasser', department: 'Computer Science', graduationYear: 2024, jobTitle: 'Junior Developer', currentCompany: 'Freelance', avatarImg: 8, city: 'Dhaka', country: 'Bangladesh' },
  { fullName: 'Isabella Rossi', department: 'Design', graduationYear: 2022, jobTitle: 'Product Designer', currentCompany: 'Figma', avatarImg: 31, city: 'Milan', country: 'Italy' },
  { fullName: 'Kwame Mensah', department: 'Business', graduationYear: 2024, jobTitle: 'Analyst', currentCompany: 'Deloitte', avatarImg: 51, city: 'Accra', country: 'Ghana' },
  // A handful more, purely to get useful density for testing pagination/search.
  { fullName: 'Ana Torres', department: 'Design', graduationYear: 2019, jobTitle: 'Design Lead', currentCompany: 'Canva', avatarImg: 34, city: 'Sydney', country: 'Australia' },
  { fullName: 'Ravi Shankar', department: 'Mechanical Eng.', graduationYear: 2018, jobTitle: 'Robotics Engineer', currentCompany: 'Boston Dynamics', avatarImg: 17, city: 'Boston', country: 'USA' },
  { fullName: 'Zainab Ahmed', department: 'Computer Science', graduationYear: 2021, jobTitle: 'ML Engineer', currentCompany: 'OpenAI', avatarImg: 9, city: 'San Francisco', country: 'USA' },
  { fullName: 'Tomasz Kowalski', department: 'Business', graduationYear: 2020, jobTitle: 'Growth Lead', currentCompany: 'Revolut', avatarImg: 61, city: 'London', country: 'UK' },
  { fullName: 'Mei Lin', department: 'Design', graduationYear: 2023, jobTitle: 'Visual Designer', currentCompany: 'Airbnb', avatarImg: 41, city: 'Singapore', country: 'Singapore' },
  { fullName: 'Samuel Okonkwo', department: 'Mechanical Eng.', graduationYear: 2022, jobTitle: 'Product Engineer', currentCompany: 'Tesla', avatarImg: 26, city: 'Fremont', country: 'USA' },
];

const SKILL_POOL: Array<{ name: string; category: string }> = [
  { name: 'React', category: 'Frameworks' },
  { name: 'Node.js', category: 'Frameworks' },
  { name: 'PostgreSQL', category: 'Databases' },
  { name: 'AWS', category: 'Cloud Platforms' },
  { name: 'System Design', category: 'Soft Skills' },
  { name: 'Mentoring', category: 'Soft Skills' },
  { name: 'Python', category: 'Programming Languages' },
  { name: 'Figma', category: 'DevOps Tools' },
  { name: 'Product Strategy', category: 'Soft Skills' },
  { name: 'Public Speaking', category: 'Soft Skills' },
];

async function ensureSkill(name: string, category: string) {
  return prisma.skill.upsert({ where: { name }, update: {}, create: { name, category } });
}

async function main() {
  const university = await prisma.university.upsert({
    where: { emailDomain: EMAIL_DOMAIN },
    update: {},
    create: { name: UNIVERSITY_NAME, emailDomain: EMAIL_DOMAIN },
  });

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  // --- Primary demo user: Amara Okafor (full detail, matches mockData.ts) ---
  const amara = await prisma.user.upsert({
    where: { email: 'amara.okafor@diu.edu.bd' },
    update: {},
    create: {
      email: 'amara.okafor@diu.edu.bd',
      passwordHash,
      status: 'EMAIL_VERIFIED',
      reviewedAt: new Date(),
      universityId: university.id,
      profile: {
        create: {
          universityId: university.id,
          fullName: 'Amara Okafor',
          department: 'Computer Science',
          graduationYear: 2020,
          jobTitle: 'Senior Software Engineer',
          currentCompany: 'Nimbus Analytics',
          city: 'Austin',
          country: 'USA',
          bio: 'Building developer tools by day, mentoring CS juniors by night.',
          cover: 'linear-gradient(120deg,#2563EB,#1D4ED8 60%,#F97316)',
        },
      },
    },
  });

  const careerEntries: Array<{
    company: string;
    position: string;
    startDate: Date;
    endDate: Date | null;
    description: string;
  }> = [
    {
      company: 'Nimbus Analytics',
      position: 'Senior Software Engineer',
      startDate: new Date('2023-01-01'),
      endDate: null,
      description: 'Leading the platform team building real-time data pipelines.',
    },
    {
      company: 'Nimbus Analytics',
      position: 'Software Engineer',
      startDate: new Date('2021-01-01'),
      endDate: new Date('2023-01-01'),
      description: 'Shipped core billing and reporting features.',
    },
    {
      company: 'Brightlane Labs',
      position: 'Junior Developer',
      startDate: new Date('2020-01-01'),
      endDate: new Date('2021-01-01'),
      description: 'First engineering role after graduation, full-stack web apps.',
    },
    {
      company: UNIVERSITY_NAME,
      position: 'Graduated — B.Sc. Computer Science',
      startDate: new Date('2020-01-01'),
      endDate: new Date('2020-01-01'),
      description: 'Class of 2020, Computer Science department.',
    },
  ];

  for (const entry of careerEntries) {
    const existing = await prisma.careerEntry.findFirst({
      where: { userId: amara.id, company: entry.company, position: entry.position },
    });
    if (!existing) {
      await prisma.careerEntry.create({ data: { ...entry, userId: amara.id } });
    }
  }

  const amaraSkills: Array<{ name: string; category: string; proficiency: number }> = [
    { name: 'React', category: 'Frameworks', proficiency: 90 },
    { name: 'Node.js', category: 'Frameworks', proficiency: 82 },
    { name: 'PostgreSQL', category: 'Databases', proficiency: 75 },
    { name: 'AWS', category: 'Cloud Platforms', proficiency: 68 },
    { name: 'System Design', category: 'Soft Skills', proficiency: 80 },
    { name: 'Mentoring', category: 'Soft Skills', proficiency: 88 },
  ];
  for (const s of amaraSkills) {
    const skill = await ensureSkill(s.name, s.category);
    await prisma.userSkill.upsert({
      where: { userId_skillId: { userId: amara.id, skillId: skill.id } },
      update: { proficiency: s.proficiency },
      create: { userId: amara.id, skillId: skill.id, proficiency: s.proficiency },
    });
  }

  // --- The other ~19 users: profile + 2 random skills each, no career history ---
  const seededUsers = [amara];
  for (const u of OTHER_USERS) {
    const email = emailFor(u.fullName);
    const leavePending = ['Tariq Nasser', 'Zainab Ahmed'].includes(u.fullName);
    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        email,
        reviewedAt: leavePending ? null : new Date(),
        passwordHash,
        status: 'EMAIL_VERIFIED',
        universityId: university.id,
        profile: {
          create: {
            universityId: university.id,
            fullName: u.fullName,
            department: u.department,
            graduationYear: u.graduationYear,
            jobTitle: u.jobTitle,
            currentCompany: u.currentCompany,
            city: u.city,
            country: u.country,
            bio: u.bio,
            cover: 'linear-gradient(120deg,#2563EB,#1D4ED8 60%,#F97316)',
          },
        },
      },
    });
    seededUsers.push(user);

    const picks = [SKILL_POOL[seededUsers.length % SKILL_POOL.length], SKILL_POOL[(seededUsers.length * 3) % SKILL_POOL.length]];
    for (const pick of picks) {
      const skill = await ensureSkill(pick!.name, pick!.category);
      await prisma.userSkill.upsert({
        where: { userId_skillId: { userId: user.id, skillId: skill.id } },
        update: {},
        create: { userId: user.id, skillId: skill.id, proficiency: 50 + ((user.id.charCodeAt(0) * 7) % 45) },
      });
    }
  }

  for (const name of ['Computer Science', 'Business', 'Design', 'Mechanical Eng.']) {
    await prisma.department.upsert({
      where: { universityId_name: { universityId: university.id, name } },
      update: {},
      create: { universityId: university.id, name },
    });
  }

  // --- Batches: one per department and graduation year among the demo users
  // ("2020" → the 50th batch, just a demo numbering), and each demo user who
  // isn't in a batch yet is placed in theirs. Amara moderates her batch. ---
  const demoIds = seededUsers.map((u) => u.id);
  const demoProfiles = await prisma.alumniProfile.findMany({
    where: { userId: { in: demoIds }, batchId: null },
    select: { userId: true, department: true, graduationYear: true },
  });
  for (const p of demoProfiles) {
    const number = p.graduationYear - 1970;
    const batch = await prisma.batch.upsert({
      where: { universityId_department_number: { universityId: university.id, department: p.department, number } },
      update: {},
      create: { universityId: university.id, department: p.department, number, graduationYear: p.graduationYear },
    });
    await prisma.alumniProfile.update({ where: { userId: p.userId }, data: { batchId: batch.id } });
  }
  const amaraProfile = await prisma.alumniProfile.findUniqueOrThrow({ where: { userId: amara.id } });
  if (amaraProfile.batchId) {
    await prisma.batchModerator.upsert({
      where: { batchId_userId: { batchId: amaraProfile.batchId, userId: amara.id } },
      update: {},
      create: { batchId: amaraProfile.batchId, userId: amara.id },
    });
  }

  // --- Admin accounts (real RBAC, not the frontend's old demo role toggle) ---
  const superAdmin = await prisma.user.upsert({
    where: { email: 'admin@diu.edu.bd' },
    update: {},
    create: {
      email: 'admin@diu.edu.bd',
      passwordHash,
      status: 'EMAIL_VERIFIED',
      role: 'SUPER_ADMIN',
      universityId: university.id,
      profile: {
        create: {
          universityId: university.id,
          fullName: 'Super Admin',
          department: 'Administration',
          graduationYear: 2015,
        },
      },
    },
  });

  const deptAdmin = await prisma.user.upsert({
    where: { email: 'cs.admin@diu.edu.bd' },
    update: {},
    create: {
      email: 'cs.admin@diu.edu.bd',
      passwordHash,
      status: 'EMAIL_VERIFIED',
      role: 'DEPT_ADMIN',
      managedDepartment: 'Computer Science',
      universityId: university.id,
      profile: {
        create: {
          universityId: university.id,
          fullName: 'CS Department Admin',
          department: 'Computer Science',
          graduationYear: 2012,
        },
      },
    },
  });

  console.log(
    `Seeded: ${university.name}, ${seededUsers.length} users (all password: ${DEMO_PASSWORD}). Primary demo login: ${amara.email}. Admins: ${superAdmin.email} (SUPER_ADMIN), ${deptAdmin.email} (DEPT_ADMIN, Computer Science). Amara moderates her batch.`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
