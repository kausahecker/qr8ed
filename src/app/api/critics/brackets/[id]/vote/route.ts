import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUser } from "@/lib/auth-helpers";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: bracketId } = await params;
  const body = await req.json();
  const { matchupId, entityId } = body;

  if (!matchupId || !entityId) {
    return NextResponse.json({ error: "matchupId and entityId required" }, { status: 400 });
  }

  const bracket = await prisma.bracket.findUnique({ where: { id: bracketId } });
  if (!bracket) return NextResponse.json({ error: "Bracket not found" }, { status: 404 });
  if (bracket.status === "completed") {
    return NextResponse.json({ error: "Bracket is completed" }, { status: 400 });
  }

  const matchup = await prisma.bracketMatchup.findUnique({ where: { id: matchupId } });
  if (!matchup || matchup.bracketId !== bracketId) {
    return NextResponse.json({ error: "Matchup not found in this bracket" }, { status: 404 });
  }
  if (entityId !== matchup.entity1Id && entityId !== matchup.entity2Id) {
    return NextResponse.json({ error: "entityId not in this matchup" }, { status: 400 });
  }
  if (!matchup.entity1Id || !matchup.entity2Id) {
    return NextResponse.json({ error: "Matchup not ready yet" }, { status: 400 });
  }

  await prisma.bracketVote.upsert({
    where: { matchupId_userId: { matchupId, userId: user.id } },
    create: { matchupId, userId: user.id, entityId },
    update: { entityId },
  });

  // Check if this matchup now has a majority winner
  const votes = await prisma.bracketVote.findMany({ where: { matchupId } });
  const e1Votes = votes.filter((v) => v.entityId === matchup.entity1Id).length;
  const e2Votes = votes.filter((v) => v.entityId === matchup.entity2Id).length;
  const totalVotes = votes.length;

  let winnerId: string | null = null;
  if (totalVotes >= 1) {
    if (e1Votes > e2Votes) winnerId = matchup.entity1Id;
    else if (e2Votes > e1Votes) winnerId = matchup.entity2Id;
  }

  if (winnerId && winnerId !== matchup.winnerId) {
    await prisma.bracketMatchup.update({
      where: { id: matchupId },
      data: { winnerId },
    });

    await tryAdvanceRound(bracketId, matchup.round);
  }

  return NextResponse.json({ ok: true, winnerId });
}

async function tryAdvanceRound(bracketId: string, round: number) {
  const roundMatchups = await prisma.bracketMatchup.findMany({
    where: { bracketId, round },
    orderBy: { position: "asc" },
  });

  if (roundMatchups.some((m) => !m.winnerId)) return;

  const bracket = await prisma.bracket.findUnique({ where: { id: bracketId } });
  if (!bracket) return;

  const totalRounds = Math.log2(bracket.size);
  const nextRound = round + 1;

  if (nextRound >= totalRounds) {
    await prisma.bracket.update({
      where: { id: bracketId },
      data: { status: "completed" },
    });
    return;
  }

  const existingNext = await prisma.bracketMatchup.findMany({
    where: { bracketId, round: nextRound },
  });

  for (let i = 0; i < roundMatchups.length; i += 2) {
    const w1 = roundMatchups[i];
    const w2 = roundMatchups[i + 1];
    if (!w1 || !w2) continue;

    const winner1 = w1.winnerId === w1.entity1Id
      ? { id: w1.entity1Id, name: w1.entity1Name, image: w1.entity1Image }
      : { id: w1.entity2Id, name: w1.entity2Name, image: w1.entity2Image };
    const winner2 = w2.winnerId === w2.entity1Id
      ? { id: w2.entity1Id, name: w2.entity1Name, image: w2.entity1Image }
      : { id: w2.entity2Id, name: w2.entity2Name, image: w2.entity2Image };

    const pos = i / 2;
    const existing = existingNext.find((m) => m.position === pos);

    if (existing) {
      await prisma.bracketMatchup.update({
        where: { id: existing.id },
        data: {
          entity1Id: winner1.id, entity1Name: winner1.name, entity1Image: winner1.image,
          entity2Id: winner2.id, entity2Name: winner2.name, entity2Image: winner2.image,
          winnerId: null,
        },
      });
      await prisma.bracketVote.deleteMany({ where: { matchupId: existing.id } });
    } else {
      await prisma.bracketMatchup.create({
        data: {
          bracketId,
          round: nextRound,
          position: pos,
          entity1Id: winner1.id, entity1Name: winner1.name, entity1Image: winner1.image,
          entity2Id: winner2.id, entity2Name: winner2.name, entity2Image: winner2.image,
        },
      });
    }
  }
}
