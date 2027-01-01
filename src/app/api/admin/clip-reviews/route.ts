import { NextResponse } from "next/server";
import { z } from "zod";
import { withApi } from "@/shared/api/handler";
import { ForbiddenError } from "@/shared/api/errors";
import { canManageClips } from "@/lib/permissions";
import { adminDatabase } from "@/domains/operations/admin-overview.service";
import {
  reviewOverview,
  type ReviewRow,
  type AudioNeed,
  type WorkSummary,
} from "@/domains/archive/review-history";
import { currentReviewedAt } from "@/domains/archive/verification-filter";
import { hasCurrentAiReview } from "@/shared/utils/clip-verification";

const schema = z.object({
  view: z.enum(["history", "work", "detail", "overview"]).default("history"),
  shareId: z.string().max(100).optional(),
});
const send = (data: unknown) =>
  NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });

export const GET = withApi({ auth: "user", schema }, async ({ session, input }) => {
  if (!session?.user || !canManageClips(session.user))
    throw new ForbiddenError("클립 관리 권한이 필요합니다.");
  const db = await adminDatabase();
  const history = db.collection<{ job: string; rows: ReviewRow[]; audio: AudioNeed[]; importedAt: Date }>(
    "adminclipreviewhistory",
  );
  const snapshot = await history.findOne(
    { job: "20261231" },
    {
      sort: { importedAt: -1 },
      projection:
        input.view === "work"
          ? { audio: 1, importedAt: 1 }
          : input.view === "detail"
            ? { rows: { $elemMatch: { shareId: input.shareId ?? "" } } }
            : { rows: 1, importedAt: 1 },
    },
  );
  if (input.view === "overview") {
    return send({ ...reviewOverview(snapshot?.rows ?? []), importedAt: snapshot?.importedAt ?? null });
  }
  if (input.view === "detail") {
    const row = snapshot?.rows?.[0];
    const timeline = row?.timelineId
      ? await db
          .collection("parsedtimelines")
          .findOne(
            { id: row.timelineId, videoId: row.videoId },
            { projection: { commentId: 1, platform: 1 } },
          )
      : null;
    const comment = timeline?.commentId
      ? await db
          .collection("timelinecomments")
          .findOne(
            { commentId: timeline.commentId, platform: timeline.platform ?? "youtube" },
            { projection: { text: 1 } },
          )
      : null;
    const notes = input.shareId
      ? await db
          .collection("adminclipreviewnotes")
          .find(
            { shareId: input.shareId },
            { projection: { _id: 0, body: 1, createdAt: 1, videoId: 1, startTime: 1, endTime: 1 } },
          )
          .sort({ createdAt: -1 })
          .limit(30)
          .toArray()
      : [];
    return send({ row, comment: comment?.text, notes });
  }
  if (input.view === "work") {
    const groups = new Map<string, WorkSummary["groups"][number]>();
    const cursor = db.collection("parsedtimelines").find(
      { isRelevant: true, isExcluded: { $ne: true }, "matchedSong.songId": { $in: ["", null] } },
      {
        projection: {
          songTitle: 1,
          artist: 1,
          videoId: 1,
          platform: 1,
          startTimeSeconds: 1,
          endTimeSeconds: 1,
          isTimeVerified: 1,
          aiRangeReview: 1,
          candidateListeningNote: 1,
        },
      },
    );
    for await (const r of cursor) {
      if (!r.songTitle?.trim()) continue;
      const song = [r.artist, r.songTitle].filter(Boolean).join(" · ");
      const key = song.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
      const group = groups.get(key) ?? { song, kept: 0, candidates: [] };
      const note = String(r.candidateListeningNote ?? "");
      const valid =
        !/^(제외|보류)/.test(note) &&
        (/^유지/.test(note) ||
          !!r.isTimeVerified ||
          hasCurrentAiReview({
            videoId: r.videoId,
            startTime: r.startTimeSeconds,
            endTime: r.endTimeSeconds,
            aiClipReview: r.aiRangeReview,
          }));
      const item = {
        videoId: r.videoId,
        platform: r.platform ?? "youtube",
        start: r.startTimeSeconds,
        note,
        valid,
      };
      const prior = group.candidates.find((c) => c.videoId === item.videoId && c.start === item.start);
      if (!prior) group.candidates.push(item);
      else if (valid && !prior.valid) Object.assign(prior, item);
      groups.set(key, group);
    }
    for (const g of groups.values()) g.kept = g.candidates.filter((c) => c.valid).length;
    return send({
      audio: snapshot?.audio ?? [],
      importedAt: snapshot?.importedAt,
      groups: [...groups.values()].sort(
        (a, b) => b.kept - a.kept || b.candidates.length - a.candidates.length,
      ),
    });
  }
  const rows = snapshot?.rows ?? [];
  const clips = await db
    .collection("songvideos")
    .find(
      { shareId: { $in: rows.map((r) => r.shareId) } },
      {
        projection: {
          shareId: 1,
          videoId: 1,
          startTime: 1,
          endTime: 1,
          aiClipReview: 1,
          isVerified: 1,
          sourceUnavailable: 1,
          currentReviewedAt,
        },
      },
    )
    .toArray();
  const lookup = new Map(clips.map((v) => [v.shareId, v]));
  return send(
    rows.map((row) => {
      const v = lookup.get(row.shareId),
        [s, e] = row.saved ?? row.humanRange ?? row.original;
      return {
        ...row,
        clipId: v ? String(v._id) : undefined,
        currentReviewedAt: v?.currentReviewedAt instanceof Date ? v.currentReviewedAt.toISOString() : null,
        human: !!v?.isVerified,
        ai:
          !!v &&
          !v.isVerified &&
          hasCurrentAiReview({
            videoId: v.videoId,
            startTime: v.startTime,
            endTime: v.endTime,
            aiClipReview: v.aiClipReview,
          }),
        stale:
          !v ||
          (Boolean(row.humanRange) && !v.isVerified) ||
          v.videoId !== row.videoId ||
          v.startTime !== s ||
          (v.endTime ?? null) !== e,
        unavailable: !v || !!v.sourceUnavailable,
      };
    }),
  );
});

const noteSchema = z.object({
  shareId: z.string().min(1).max(100),
  videoId: z.string().min(1).max(100),
  startTime: z.number().nonnegative(),
  endTime: z.number().nullable(),
  body: z.string().trim().min(1).max(500),
});
export const POST = withApi({ auth: "user", schema: noteSchema }, async ({ session, input }) => {
  if (!session?.user || !canManageClips(session.user))
    throw new ForbiddenError("클립 관리 권한이 필요합니다.");
  const db = await adminDatabase();
  const { body, ...source } = input;
  const clip = await db.collection("songvideos").findOne(source, { projection: { _id: 1 } });
  if (!clip) return NextResponse.json({ error: "클립이 변경됐습니다. 다시 확인하세요." }, { status: 409 });
  await db
    .collection("adminclipreviewnotes")
    .insertOne({ ...source, body, author: session.user.userId, createdAt: new Date() });
  return send({ success: true });
});
