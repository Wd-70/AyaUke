import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { WorkSummary } from "@/domains/archive/review-history";
import { adminPanel, adminControl, adminMuted } from "@/components/admin/AdminPrimitives";
import { formatTime } from "../live-clips/clip-types";

export default function ReviewPrep({ openSong }: { openSong: (text: string) => void }) {
  const [open, setOpen] = useState(false);
  const [onlyReady, setReady] = useState(true);
  const [search, setSearch] = useState("");
  const { data, isError } = useQuery<WorkSummary>({
    queryKey: ["admin-clips", "prep"],
    enabled: open,
    queryFn: async () => {
      const res = await fetch("/api/admin/clip-reviews?view=work");
      if (!res.ok) throw Error();
      return res.json();
    },
  });
  const groups = data?.groups.filter(
    (g) => (!onlyReady || g.kept >= 4) && g.song.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <details className={adminPanel + " p-4 text-sm"} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer font-semibold">생성 준비 · 미등록곡 후보 및 필요한 음원</summary>
      {isError ? (
        <p role="alert">준비 목록을 불러오지 못했습니다.</p>
      ) : !data ? (
        <p>조회 중…</p>
      ) : (
        <>
          <div className="my-3 flex flex-wrap items-center gap-3">
            <input
              type="search"
              className={adminControl}
              placeholder="미등록곡 검색"
              aria-label="미등록곡 검색"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <label>
              <input type="checkbox" checked={onlyReady} onChange={(e) => setReady(e.target.checked)} />{" "}
              유지·검증 후보 4건 이상
            </label>
            <span>{groups?.length}곡</span>
          </div>
          <p className={adminMuted + " mb-2 text-xs"}>
            같은 가수·곡명 기준입니다. 제외·보류를 빼고 유지 메모 또는 현재 구간 검증이 있는 후보를
            집계합니다. 완창 여부는 메모를 확인하세요.
          </p>
          <div className="max-h-80 overflow-auto">
            {groups?.map((g) => (
              <details key={g.song} className="border-b border-gray-400/20 py-2">
                <summary className="cursor-pointer">
                  {g.song}　{g.kept} / {g.candidates.length}건
                </summary>
                {g.candidates.map((c) => (
                  <p className="my-2 text-xs" key={c.videoId + "-" + c.start}>
                    <a
                      className="underline"
                      href={
                        "/admin?tab=clip-workflow&platform=" +
                        c.platform +
                        "&video=" +
                        encodeURIComponent(c.videoId)
                      }
                    >
                      {c.videoId} · {formatTime(c.start)}
                    </a>
                    　{c.note || (c.valid ? "구간 검증" : "미확인")}
                  </p>
                ))}
                <button
                  className={adminControl}
                  onClick={() => openSong(g.song.split(" · ").at(-1) ?? g.song)}
                >
                  후보 검토
                </button>
              </details>
            ))}
          </div>
          <h4 className="mt-4 font-semibold">필요한 음원 · {data.audio.length}건</h4>
          <p className={adminMuted + " text-xs"}>
            {data.importedAt
              ? new Date(data.importedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }) + " 가져옴"
              : "목록 미연결"}
          </p>
          {data.audio.map((a) => (
            <a
              className="block py-2 hover:underline"
              key={a.videoId + a.time + a.song}
              href={
                "/admin?tab=clip-workflow&platform=" +
                (a.platform === "치지직" ? "chzzk" : "youtube") +
                "&video=" +
                encodeURIComponent(a.videoId)
              }
            >
              {a.song} · {a.platform} {a.videoId} · {a.task} <b className="tabular-nums">{a.missing}</b>
            </a>
          ))}
        </>
      )}
    </details>
  );
}
