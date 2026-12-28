import "dotenv/config";
import { PrismaClient, PublicAdminRole } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const emailArg = process.argv.find((arg) => arg.startsWith("--email="));
  const roleArg = process.argv.find((arg) => arg.startsWith("--role="));
  const email = emailArg?.slice("--email=".length).trim().toLowerCase();
  const role = roleArg?.slice("--role=".length) as PublicAdminRole | undefined;
  if (!email || !role || !Object.values(PublicAdminRole).includes(role)) {
    throw new Error("Usage: npx ts-node scripts/public-learning/grant-admin.ts --email=<email> --role=SUPER_ADMIN|CONTENT_EDITOR|SUPPORT|ANALYST");
  }
  const learner = await prisma.learner.findUnique({ where: { email }, select: { id: true, email: true } });
  if (!learner) throw new Error("Learner not found. Register the public learner before granting admin access.");
  const membership = await prisma.publicAdminMembership.upsert({
    where: { learnerId: learner.id },
    create: { learnerId: learner.id, role },
    update: { role, enabled: true },
  });
  await prisma.publicAuditLog.create({ data: { actorLearnerId: learner.id, action: "admin.bootstrap.granted", entityType: "PublicAdminMembership", entityId: membership.id, metadata: { email, role } } });
  process.stdout.write(`Granted ${role} to ${learner.email}\n`);
}

main().finally(() => prisma.$disconnect());
