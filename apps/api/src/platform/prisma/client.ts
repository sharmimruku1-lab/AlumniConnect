import { PrismaClient } from '@prisma/client';

/**
 * Single shared PrismaClient instance for the whole process. Creating a new
 * client per request would exhaust Postgres connections.
 */
export const prisma = new PrismaClient();
