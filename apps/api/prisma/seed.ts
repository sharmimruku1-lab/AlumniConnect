/**
 * Seeds the exact same demo data the frontend prototype already shows via
 * apps/web/src/lib/mockData.ts, so a developer running both apps in dev sees
 * one consistent person (Amara Okafor) whether the data comes from Zustand
 * mock state or a real GET /me call.
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const UNIVERSITY_NAME = 'Daffodil International University';
const EMAIL_DOMAIN = 'diu.edu.bd';
const DEMO_PASSWORD = 'Password123!';

async function main() {
  const university = await prisma.university.upsert({
    where: { emailDomain: EMAIL_DOMAIN },
    update: {},
    create: { name: UNIVERSITY_NAME, emailDomain: EMAIL_DOMAIN },
  });

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  const user = await prisma.user.upsert({
    where: { email: 'amara.okafor@diu.edu.bd' },
    update: {},
    create: {
      email: 'amara.okafor@diu.edu.bd',
      passwordHash,
      status: 'EMAIL_VERIFIED',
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
          avatarUrl: 'https://i.pravatar.cc/200?img=68',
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
      where: { userId: user.id, company: entry.company, position: entry.position },
    });
    if (!existing) {
      await prisma.careerEntry.create({ data: { ...entry, userId: user.id } });
    }
  }

  const skills: Array<{ name: string; category: string; proficiency: number }> = [
    { name: 'React', category: 'Frameworks', proficiency: 90 },
    { name: 'Node.js', category: 'Frameworks', proficiency: 82 },
    { name: 'PostgreSQL', category: 'Databases', proficiency: 75 },
    { name: 'AWS', category: 'Cloud Platforms', proficiency: 68 },
    { name: 'System Design', category: 'Soft Skills', proficiency: 80 },
    { name: 'Mentoring', category: 'Soft Skills', proficiency: 88 },
  ];

  for (const s of skills) {
    const skill = await prisma.skill.upsert({
      where: { name: s.name },
      update: {},
      create: { name: s.name, category: s.category },
    });
    await prisma.userSkill.upsert({
      where: { userId_skillId: { userId: user.id, skillId: skill.id } },
      update: { proficiency: s.proficiency },
      create: { userId: user.id, skillId: skill.id, proficiency: s.proficiency },
    });
  }

  console.log(`Seeded: ${university.name}, user ${user.email} (password: ${DEMO_PASSWORD})`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
