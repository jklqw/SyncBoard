-- CreateEnum
CREATE TYPE "BoardType" AS ENUM ('WHITEBOARD', 'CODE');

-- AlterTable
ALTER TABLE "Board" ADD COLUMN     "type" "BoardType" NOT NULL DEFAULT 'WHITEBOARD';
