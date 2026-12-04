import { dbQuery } from "@/lib/db/pool";
import { scoreCandidate, type CandidateProfile, type SearchCriteria } from "@/lib/matching/score";
import { sendPushToUser } from "./sendPush";

export async function notifyRadarMatchesForNewProfile(
  newUserId: string,
  candidate: CandidateProfile
): Promise<void> {
  try {
    const rows = await dbQuery<{ user_id: string; criteria: SearchCriteria }>(
      `select distinct on (pr.user_id) pr.user_id, s.criteria
       from public.saved_searches s
       join public.profiles pr on pr.id = s.profile_id
       where pr.user_id <> $1
         and exists (
           select 1 from public.push_subscriptions ps where ps.user_id = pr.user_id
         )
       order by pr.user_id, s.created_at desc`,
      [newUserId]
    );

    if (rows.length === 0) return;

    const matchedUserIds: string[] = [];
    for (const row of rows) {
      if (!row.criteria) continue;
      const match = scoreCandidate(row.criteria, candidate);
      if (match) {
        matchedUserIds.push(row.user_id);
      }
    }

    if (matchedUserIds.length === 0) return;

    await Promise.allSettled(
      matchedUserIds.map((uid) =>
        sendPushToUser(uid, {
          title: "Twin Radar: New match joined!",
          body: "Someone matching your saved Wrapped card just joined AudioTwin.",
          url: "/connections",
        })
      )
    );
  } catch {
    // Non-blocking: never break profile save on radar notification error
  }
}
