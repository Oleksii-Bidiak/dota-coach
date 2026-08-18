import { Button, Card } from "@dotacoach/ui";
import { useMutation } from "@tanstack/react-query";

import { createRoom } from "../api";
import { ErrorNote } from "../components/Notices";
import { useUiStrings } from "../i18n";
import { roomHref } from "../routing";

/**
 * «Відкрити кімнату» (SPEC-0073) — rendered under the owner's own report, so
 * the 409 case (no report yet) cannot arise from here. POST /api/rooms is
 * idempotent per (account, match): clicking again after a reload simply
 * returns the same live link.
 */
export function RoomControls({
  steamAccountId,
  matchId,
}: {
  steamAccountId: number;
  matchId: number;
}) {
  const t = useUiStrings();
  const open = useMutation({
    mutationFn: () => createRoom(steamAccountId, matchId),
  });

  return (
    <section aria-label={t.regionRoomControls}>
      <Card padding="md">
        {open.isSuccess ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-body">{t.roomLinkReady}</p>
            <a
              className="font-mono text-sm text-hi underline"
              href={roomHref(open.data)}
            >
              {t.roomOpenLink}
            </a>
          </div>
        ) : (
          <Button
            variant="secondary"
            disabled={open.isPending}
            onClick={() => open.mutate()}
          >
            {t.roomOpen}
          </Button>
        )}
        {open.isError && <ErrorNote error={open.error} />}
      </Card>
    </section>
  );
}
