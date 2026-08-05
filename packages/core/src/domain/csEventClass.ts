import { CS_EVENT_CLASS_TABLE } from "./csEventClassTable";

/**
 * What unit a STRATZ `csEvents.npcId` actually is (SPEC-0037 §F).
 *
 * SPEC-0035 established that the ints ARE stable cross-match identities and
 * left them banned anyway, because WHICH creep each one is was never
 * established and the only decode source would have been a community table
 * this repo does not trust unverified. §F removed that obstacle with Valve's
 * own data: the replay's combat log names the unit that died where STRATZ gives
 * an int for the same event, so the mapping is READ rather than looked up.
 *
 * **The ban is lifted only for the ids in the table.** An id absent from it is
 * still banned and this returns `undefined` — never a guess, never a "probably
 * a creep". The table states its own coverage in its header, and it grows only
 * by re-running the join over more acquired replays.
 *
 * Returns Valve's unit key (`npc_dota_creep_badguys_melee`), not a display
 * name: it is the identity, and any wording a user sees is a separate decision
 * that belongs to whatever ships the 🔴 creep-wave content.
 */
export function csEventClass(npcId: number): string | undefined {
  return CS_EVENT_CLASS_TABLE.get(npcId);
}
