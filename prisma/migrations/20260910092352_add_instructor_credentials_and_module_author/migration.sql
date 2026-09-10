-- AlterTable
ALTER TABLE "Module" ADD COLUMN     "instructorId" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "credentials" TEXT;

-- AddForeignKey
ALTER TABLE "Module" ADD CONSTRAINT "Module_instructorId_fkey" FOREIGN KEY ("instructorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
