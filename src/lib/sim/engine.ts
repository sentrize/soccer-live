/**
 * ============================================================================
 * SIM ENGINE (DATA_MODEL §3.6–§3.7)
 * ============================================================================
 * The authoritative 24/7 content source. Holds `SimMatchState`s on a
 * compressed clock (~1 football-min per few real seconds), advances live
 * matches on `tick(now)`, starts upcoming at kickoff, retires finished, and
 * balances supply (6–10 LIVE / 8–12 UPCOMING / rolling finished window).
 *
 * `getSnapshot()` projects everything into a rich, internally-consistent
 * `TournamentSnapshot` of UI-facing domain types. State changes emit
 * eventBus GOAL / RED_CARD / KICKOFF / FULLTIME events.
 *
 * Fully deterministic: every match's history is reconstructable from
 * `{seed, minute}`, so a refresh/restart replays identical events/stats.
 */

import type {
  Bracket,
  GroupTable,
  Match,
  MatchEvent,
  MatchStatus,
  MomentumPoint,
  NewsItem,
  Player,
  RankingRow,
  ScorerLeader,
  AssistLeader,
  GoalkeeperLeader,
  PlayerRatingLeader,
  Stage,
  Team,
  Tournament,
  TournamentSnapshot,
  Venue,
} from "@/lib/types";
import { eventBus } from "@/lib/events";
import { hashString } from "@/lib/utils";
import { rngFor } from "./rng";
import {
  attackIntensity,
  cornerEvent,
  fullTimeEvent,
  halfTimeEvent,
  kickoffEvent,
  maybeCard,
  maybeSub,
  offsideEvent,
  resolveShot,
  shootout,
  updateMomentum,
  updatePossession,
  varEvent,
  type SimMatchState,
  type SimStatus,
} from "./model";
import { TEAMS, TEAM_STRENGTHS, getStrength, teamId, type TeamStrength } from "@/lib/data/seed/teams";
import { getSquad, getStartingXI } from "@/lib/data/seed/players";
import { VENUES, getVenueBySlug } from "@/lib/data/seed/venues";
import { GROUP_TABLES } from "@/lib/data/seed/groups";
import { buildBracket, KNOCKOUT_SEEDS } from "@/lib/data/seed/bracket";

// ---------------------------------------------------------------------------
// Tuning
// ---------------------------------------------------------------------------

const SIM = {
  MINUTE_MS: 6_000, // 1 football-min = 6 real s → ~9 real min per 90'
  STAGGER_MS: 90_000, // kickoff cadence for freshly-appended fixtures
  LIVE_TARGET: 8,
  UPCOMING_TARGET: 10,
  FINISHED_KEEP_MS: 3 * 3600_000, // rolling 3h window
  HT_MS: 2 * 6_000, // half-time break length in real ms
  EVENT_CAP: 60, // bounded per-match event history
} as const;

const STAGES: Record<SimMatchState["stageCode"], Stage> = {
  GROUP: "GROUP",
  R32: "ROUND_OF_32",
  R16: "ROUND_OF_16",
  QF: "QUARTER_FINAL",
  SF: "SEMI_FINAL",
  "3RD": "THIRD_PLACE",
  FINAL: "FINAL",
};

const STAGE_LABEL: Record<Stage, string> = {
  GROUP: "Group Stage",
  ROUND_OF_32: "Round of 32",
  ROUND_OF_16: "Round of 16",
  QUARTER_FINAL: "Quarter-final",
  SEMI_FINAL: "Semi-final",
  THIRD_PLACE: "Third-place Play-off",
  FINAL: "Final",
};

// ---------------------------------------------------------------------------
// Engine
// ---------------------------------------------------------------------------

export class SimEngine {
  private matches = new Map<string, SimMatchState>();
  private archived = new Set<string>();
  private started = false;
  private lastNow = 0;
  private seqCounter = 0;

  // Cross-match aggregates accumulated as goals are scored, so leaderboards are
  // consistent with what actually happened on screen.
  private scorerGoals = new Map<string, number>(); // playerId → goals
  private scorerAssists = new Map<string, number>();
  private scorerPens = new Map<string, number>();
  private playerTeam = new Map<string, string>(); // playerId → teamId
  private playerRef = new Map<string, Player>();

  // Persist final scores of retired matches so cumulative tournament stats hold.
  constructor(private now = Date.now()) {
    this.lastNow = now;
    this.bootstrap(now);
  }

  // ----- bootstrap ---------------------------------------------------------

  /** Seed the known knockout state + a healthy supply of live/upcoming games. */
  private bootstrap(now: number) {
    if (this.started) return;
    this.started = true;

    // Index every squad player for later name/team lookups.
    for (const t of TEAMS) {
      for (const p of getSquad(t.id)) {
        this.playerTeam.set(p.id, t.id);
        this.playerRef.set(p.id, p);
      }
    }

    // 1) Seed the canonical knockout matches (QF1 FT, QF2 PEN, QF3 LIVE, QF4 upcoming).
    for (const seed of KNOCKOUT_SEEDS) {
      const homeId = teamId(seed.homeCode);
      const awayId = teamId(seed.awayCode);
      const kickoffAt = seed.kickoffMs ?? now;
      const clockStartedAt =
        seed.liveMinute != null ? now - seed.liveMinute * SIM.MINUTE_MS : kickoffAt;

      if (seed.status === "FINISHED" && seed.finalScore) {
        // Build a completed match directly with the exact scripted scoreline.
        const st = this.makeState({
          id: seed.id,
          stageCode: "QF",
          homeId,
          awayId,
          kickoffAt,
          clockStartedAt: kickoffAt,
          seedStr: seed.id,
          forceStatus: "UPCOMING",
        });
        this.scriptFinished(st, seed.finalScore, seed.penalties, now);
        this.matches.set(st.id, st);
        continue;
      }

      // Live (QF3) or upcoming (QF4).
      const st = this.makeState({
        id: seed.id,
        stageCode: "QF",
        homeId,
        awayId,
        kickoffAt,
        clockStartedAt,
        seedStr: seed.id,
        forceStatus: seed.status === "UPCOMING" ? "UPCOMING" : "LIVE",
      });
      this.matches.set(st.id, st);
      if (seed.status !== "UPCOMING") {
        // Replay ticks 0..target so events/stats are reconstructed deterministically.
        st.status = "LIVE";
        st.minute = 0;
        this.pushEvent(st, kickoffEvent(st));
        this.catchUp(st, now, /*silent*/ true);
      }
    }

    // 2) Fill the live/upcoming supply with group-stage-style exhibition games.
    this.balanceSupply(now);
  }

  // ----- state construction ------------------------------------------------

  private makeState(opts: {
    id: string;
    stageCode: SimMatchState["stageCode"];
    homeId: string;
    awayId: string;
    kickoffAt: number;
    clockStartedAt: number;
    seedStr: string;
    forceStatus?: SimStatus;
  }): SimMatchState {
    const seed = hashString(opts.seedStr);
    const homeSquad = getStartingXI(opts.homeId);
    const awaySquad = getStartingXI(opts.awayId);
    const nameMap = (players: Player[]): Record<string, string> =>
      Object.fromEntries(players.map((p) => [p.id, p.name]));

    // Weight scorers toward attackers/mids so goal credit is realistic.
    const attackers = (players: Player[]) =>
      players.filter((p) => p.position === "FW" || p.position === "MF").map((p) => p.id);
    const homeScorers = attackers(homeSquad).length ? attackers(homeSquad) : homeSquad.map((p) => p.id);
    const awayScorers = attackers(awaySquad).length ? attackers(awaySquad) : awaySquad.map((p) => p.id);

    return {
      id: opts.id,
      stageCode: opts.stageCode,
      home: opts.homeId,
      away: opts.awayId,
      status: opts.forceStatus ?? (opts.kickoffAt <= this.now ? "LIVE" : "UPCOMING"),
      minute: 0,
      addedTime: 0,
      kickoffAt: opts.kickoffAt,
      clockStartedAt: opts.clockStartedAt,
      score: [0, 0],
      penalties: undefined,
      stats: {
        possession: [50, 50],
        shots: [0, 0],
        shotsOnTarget: [0, 0],
        corners: [0, 0],
        fouls: [0, 0],
        yellow: [0, 0],
        red: [0, 0],
        offsides: [0, 0],
        passes: [0, 0],
        passAcc: [82, 82],
        saves: [0, 0],
        xG: [0, 0],
      },
      events: [],
      momentum: 0,
      momentumTrail: [{ minute: 0, value: 0 }],
      manDown: [false, false],
      subs: [0, 0],
      seed,
      scorers: [homeScorers, awayScorers],
      scorerNames: [nameMap(homeSquad), nameMap(awaySquad)],
    };
  }

  /**
   * Fabricate a completed match with an exact final scoreline (used for the
   * scripted QF1/QF2 results). Produces plausible goal events, full-time stats,
   * and attributes goals to the leaderboards deterministically.
   */
  private scriptFinished(
    m: SimMatchState,
    finalScore: [number, number],
    penalties: [number, number] | undefined,
    now: number,
  ): void {
    m.status = "LIVE";
    m.minute = 0;
    this.pushEvent(m, kickoffEvent(m));
    const rng = rngFor(m.seed, 999);

    // Distribute goals across the 90' with deterministic minutes.
    const scriptGoals = (side: 0 | 1, count: number) => {
      for (let i = 0; i < count; i++) {
        const minute = 8 + Math.floor(rng() * 80);
        m.minute = minute;
        const scorer = this.pickScorer(m, side, rng);
        const ev: MatchEvent = {
          id: `${m.id}-g${side}-${i}`,
          minute,
          type: "GOAL",
          teamId: side === 0 ? m.home : m.away,
          playerId: scorer.id,
          playerName: scorer.name,
          detail: undefined,
        };
        this.pushEvent(m, ev);
        m.score[side]++;
        this.bump(this.scorerGoals, scorer.id);
      }
    };
    scriptGoals(0, finalScore[0]);
    scriptGoals(1, finalScore[1]);

    // Synthesize full-time stats consistent with the scoreline.
    const A = this.strength(m.home);
    const B = this.strength(m.away);
    const totalShots: [number, number] = [
      8 + finalScore[0] * 3 + (m.seed % 5),
      8 + finalScore[1] * 3 + ((m.seed >> 3) % 5),
    ];
    m.stats.shots = totalShots;
    m.stats.shotsOnTarget = [
      Math.max(finalScore[0], Math.round(totalShots[0] * 0.4)),
      Math.max(finalScore[1], Math.round(totalShots[1] * 0.4)),
    ];
    m.stats.xG = [round1Local(finalScore[0] + 0.6), round1Local(finalScore[1] + 0.5)];
    m.stats.corners = [3 + (m.seed % 6), 3 + ((m.seed >> 2) % 6)];
    m.stats.fouls = [8 + (m.seed % 8), 8 + ((m.seed >> 4) % 8)];
    m.stats.yellow = [1 + (m.seed % 3), 1 + ((m.seed >> 5) % 3)];
    m.stats.offsides = [1 + (m.seed % 3), 1 + ((m.seed >> 1) % 3)];
    m.stats.passes = [420 + (m.seed % 120), 400 + ((m.seed >> 6) % 120)];
    m.stats.saves = [m.stats.shotsOnTarget[1] - finalScore[1], m.stats.shotsOnTarget[0] - finalScore[0]].map((x) =>
      Math.max(0, x),
    ) as [number, number];
    const posHome = (100 * (A.tempo * A.attack)) / (A.tempo * A.attack + B.tempo * B.attack);
    const ph = Math.min(65, Math.max(35, Math.round(posHome)));
    m.stats.possession = [ph, 100 - ph];

    m.penalties = penalties;
    m.minute = 90;
    m.momentumTrail = [{ minute: 0, value: 0 }, { minute: 90, value: finalScore[0] > finalScore[1] ? 30 : -30 }];
    this.pushEvent(m, fullTimeEvent(m));
    m.status = "FINISHED";
    // Scripted results happened earlier today; place well inside the rolling
    // finished window (not at its edge) so they stay visible as recent results.
    m.finishedAt = now - 90 * 60_000; // ~90 min ago
  }

  private pickScorer(m: SimMatchState, side: 0 | 1, rng: () => number): { id: string; name: string } {
    const ids = m.scorers[side];
    const names = m.scorerNames[side];
    if (!ids.length) return { id: `${side === 0 ? m.home : m.away}-x`, name: "Scorer" };
    const id = ids[Math.floor(rng() * ids.length) % ids.length];
    return { id, name: names[id] ?? "Scorer" };
  }

  // ----- public tick -------------------------------------------------------

  /** Advance the whole simulation to wall-clock `now`. Idempotent / catch-up safe. */
  tick(now = Date.now()): void {
    this.now = now;
    // 1) UPCOMING → LIVE at kickoff
    for (const m of this.matches.values()) {
      if (m.status === "UPCOMING" && now >= m.kickoffAt) this.startMatch(m, now);
    }
    // 2) advance LIVE matches to their wall-clock minute
    for (const m of this.matches.values()) {
      if (this.isLive(m)) this.catchUp(m, now, false);
    }
    // 3) retire old FINISHED matches
    for (const [id, m] of this.matches) {
      if (m.status === "FINISHED" && m.finishedAt != null && now - m.finishedAt > SIM.FINISHED_KEEP_MS) {
        this.matches.delete(id);
        this.archived.add(id);
      }
    }
    // 4) keep supply healthy
    this.balanceSupply(now);
    this.lastNow = now;
  }

  private isLive(m: SimMatchState): boolean {
    return m.status === "LIVE" || m.status === "HT" || m.status === "LIVE_2H" || m.status === "ET";
  }

  /**
   * Wall-clock → game-minute, accounting for the half-time break as dead time.
   * Elapsed real time up to 45' maps 1:1; then `HT_MS` of break is subtracted
   * before the second-half minutes resume counting.
   */
  private currentMinute(m: SimMatchState, now: number): number {
    const elapsed = now - m.clockStartedAt;
    const firstHalfMs = 45 * SIM.MINUTE_MS;
    if (elapsed <= firstHalfMs) return Math.floor(elapsed / SIM.MINUTE_MS);
    const afterBreak = elapsed - firstHalfMs - SIM.HT_MS;
    if (afterBreak < 0) return 45; // inside the break
    return 45 + Math.floor(afterBreak / SIM.MINUTE_MS);
  }

  /** True while the wall clock sits inside the half-time break window. */
  private inBreakWindow(m: SimMatchState, now: number): boolean {
    const elapsed = now - m.clockStartedAt;
    const firstHalfMs = 45 * SIM.MINUTE_MS;
    return elapsed > firstHalfMs && elapsed - firstHalfMs - SIM.HT_MS < 0;
  }

  private startMatch(m: SimMatchState, now: number): void {
    m.status = "LIVE";
    m.minute = 0;
    m.clockStartedAt = now;
    this.pushEvent(m, kickoffEvent(m));
    eventBus.emit({ type: "KICKOFF", matchId: m.id, match: this.toMatch(m) });
  }

  /**
   * Replay minute ticks until `m` reaches its wall-clock target minute.
   * Half-time is dead time in the clock (see {@link currentMinute}); while the
   * wall clock sits in that window we hold HALFTIME, otherwise we resume.
   */
  private catchUp(m: SimMatchState, now: number, silent: boolean): void {
    const target = this.currentMinute(m, now);

    // If we've been sitting at HT but the break window has passed, resume.
    if (m.status === "HT" && !this.inBreakWindow(m, now)) {
      m.status = "LIVE_2H";
    }
    // If we're live but the wall clock is in the break, drop to HT.
    if ((m.status === "LIVE" || m.status === "LIVE_2H") && this.inBreakWindow(m, now) && m.minute >= 45) {
      m.status = "HT";
      m.minute = 45;
      return;
    }
    if (m.status === "HT") return; // still on break

    let guard = 0;
    while (m.minute < target && m.status !== "FINISHED" && guard < 300) {
      this.tickMinute(m, silent);
      guard++;
      // A first-half tick that reaches 45' flips us to HT; stop ticking and let
      // the break window govern the resume. (Cast defeats CFA narrowing — TS
      // can't see that `tickMinute` mutated `m.status`.)
      if ((m.status as SimStatus) === "HT") {
        if (this.inBreakWindow(m, now)) return;
        m.status = "LIVE_2H"; // break already over in wall-clock terms
      }
    }
  }

  // ----- per-minute simulation (§3.6) --------------------------------------

  private tickMinute(m: SimMatchState, silent: boolean): void {
    const rng = rngFor(m.seed, m.minute);
    const A = this.strength(m.home);
    const B = this.strength(m.away);
    updatePossession(rng, A, B, m);
    // Passes accrue with possession (approximate but internally consistent).
    m.stats.passes[0] += Math.round(6 + m.stats.possession[0] / 8);
    m.stats.passes[1] += Math.round(6 + m.stats.possession[1] / 8);

    for (const side of [0, 1] as const) {
      const [att, def] = side === 0 ? [A, B] : [B, A];
      if (rng() < attackIntensity(att, def, m, side)) {
        const { ev, goal } = resolveShot(rng, att, def, m, side);
        this.pushEvent(m, ev);
        updateMomentum(m, ev as MatchEvent & { shot?: boolean; sot?: boolean });
        if (goal) {
          this.applyScore(m, side, ev, silent);
        } else if (rng() < 0.22) {
          m.stats.corners[side]++;
          const c = cornerEvent(m, side);
          this.pushEvent(m, c);
          updateMomentum(m, c);
        }
      }
      const cardEv = maybeCard(rng, att, m, side);
      if (cardEv) {
        this.pushEvent(m, cardEv);
        updateMomentum(m, cardEv);
        if ((cardEv.type === "RED_CARD" || cardEv.type === "SECOND_YELLOW") && !silent) {
          eventBus.emit({
            type: "RED_CARD",
            matchId: m.id,
            team: side === 0 ? "home" : "away",
            match: this.toMatch(m),
            event: cardEv,
          });
        }
      }
      const sub = maybeSub(rng, m, side);
      if (sub) this.pushEvent(m, sub);
      if (rng() < 0.022 * att.tempo) {
        m.stats.offsides[side]++;
        this.pushEvent(m, offsideEvent(m, side));
      }
    }

    updateMomentum(m); // decay on quiet minutes
    if (rng() < 0.006) this.pushEvent(m, varEvent(m, rng));

    // Pass accuracy wanders realistically 78–90%.
    m.stats.passAcc = [this.wanderAcc(rng, m.stats.passAcc[0]), this.wanderAcc(rng, m.stats.passAcc[1])];

    // Record momentum sample (bounded).
    m.momentumTrail.push({ minute: m.minute, value: Math.round(m.momentum) });
    if (m.momentumTrail.length > 100) m.momentumTrail.shift();

    m.minute++;
    this.handleHalfAndFullTime(m, silent);
  }

  private wanderAcc(rng: () => number, cur: number): number {
    const next = cur + (rng() - 0.5) * 2;
    return Math.round(Math.min(92, Math.max(76, next)));
  }

  private applyScore(m: SimMatchState, side: 0 | 1, ev: MatchEvent, silent: boolean): void {
    m.score[side]++;
    // Attribute to leaderboards.
    if (ev.playerId) {
      this.bump(this.scorerGoals, ev.playerId);
      if (ev.type === "PENALTY_GOAL") this.bump(this.scorerPens, ev.playerId);
      if (ev.assistName) {
        const assistId = this.findAssistId(m, side, ev.assistName);
        if (assistId) this.bump(this.scorerAssists, assistId);
      }
    }
    if (!silent) {
      eventBus.emit({
        type: "GOAL",
        matchId: m.id,
        team: side === 0 ? "home" : "away",
        match: this.toMatch(m),
        event: ev,
        priority: "HIGH",
      });
    }
  }

  private findAssistId(m: SimMatchState, side: 0 | 1, name: string): string | undefined {
    const names = m.scorerNames[side];
    return Object.keys(names).find((id) => names[id] === name);
  }

  private handleHalfAndFullTime(m: SimMatchState, silent: boolean): void {
    // End of first half → HT (stoppage is shown cosmetically via event extra).
    if (m.status === "LIVE" && m.minute >= 45) {
      m.addedTime = 1 + Math.floor(rngFor(m.seed, 450)() * 4); // +1..+4 (display)
      m.status = "HT";
      m.htStartedAt = m.clockStartedAt + 45 * SIM.MINUTE_MS;
      m.minute = 45;
      this.pushEvent(m, halfTimeEvent(m));
      return;
    }
    // End of regulation → finalize (ET/pens handled inside finalizeMatch).
    if (m.status === "LIVE_2H" && m.minute >= 90) {
      m.addedTime = 3 + Math.floor(rngFor(m.seed, 900)() * 6); // +3..+8 (display)
      m.minute = 90;
      this.finalizeMatch(m, silent);
    }
  }

  private finalizeMatch(m: SimMatchState, silent: boolean): void {
    // Knockout: extra time + shootout if level (skipped for group games).
    if (m.stageCode !== "GROUP" && m.score[0] === m.score[1]) {
      this.playExtraTime(m, silent);
      if (m.score[0] === m.score[1]) {
        const pens = shootout(rngFor(m.seed, 1200), this.strength(m.home), this.strength(m.away));
        m.penalties = pens;
      }
    }
    m.status = "FINISHED";
    m.finishedAt = this.now;
    this.pushEvent(m, fullTimeEvent(m));
    if (!silent) {
      eventBus.emit({ type: "FULLTIME", matchId: m.id, match: this.toMatch(m) });
    }
  }

  /** 2×15' extra time at reduced base intensity + high fatigue. Full ET played. */
  private playExtraTime(m: SimMatchState, silent: boolean): void {
    m.status = "ET";
    const etEnd = 120;
    let guard = 0;
    while (m.minute < etEnd && guard++ < 40) {
      const rng = rngFor(m.seed, 90 + m.minute);
      const A = this.strength(m.home);
      const B = this.strength(m.away);
      updatePossession(rng, A, B, m);
      for (const side of [0, 1] as const) {
        const [att, def] = side === 0 ? [A, B] : [B, A];
        if (rng() < attackIntensity(att, def, m, side) * 0.75) {
          const { ev, goal } = resolveShot(rng, att, def, m, side);
          this.pushEvent(m, ev);
          updateMomentum(m, ev as MatchEvent & { shot?: boolean; sot?: boolean });
          if (goal) this.applyScore(m, side, ev, silent);
        }
      }
      m.momentumTrail.push({ minute: m.minute, value: Math.round(m.momentum) });
      if (m.momentumTrail.length > 100) m.momentumTrail.shift();
      m.minute++;
    }
    m.minute = etEnd;
  }

  // ----- helpers -----------------------------------------------------------

  private strength(id: string): TeamStrength {
    return TEAM_STRENGTHS[id] ?? getStrength(id);
  }

  private bump(map: Map<string, number>, key: string, by = 1): void {
    map.set(key, (map.get(key) ?? 0) + by);
  }

  private pushEvent(m: SimMatchState, ev: MatchEvent): void {
    m.events.push(ev);
    if (m.events.length > SIM.EVENT_CAP) m.events = m.events.slice(-SIM.EVENT_CAP);
  }

  // ----- supply orchestration (§3.7) ---------------------------------------

  private live(): SimMatchState[] {
    return [...this.matches.values()].filter((m) => this.isLive(m));
  }
  private upcoming(): SimMatchState[] {
    return [...this.matches.values()].filter((m) => m.status === "UPCOMING");
  }
  private finished(): SimMatchState[] {
    return [...this.matches.values()].filter((m) => m.status === "FINISHED");
  }

  private balanceSupply(now: number): void {
    // Promote soonest upcoming to live if we're short. Only generic exhibition
    // fixtures (`sim-*`) are eligible for early promotion — scripted knockout
    // matches (e.g. the marquee QF4) keep their scheduled kickoff.
    let liveCount = this.live().length;
    if (liveCount < SIM.LIVE_TARGET) {
      const promote = this.upcoming()
        .filter((m) => m.id.startsWith("sim-"))
        .sort((a, b) => a.kickoffAt - b.kickoffAt)
        .slice(0, SIM.LIVE_TARGET - liveCount);
      for (const m of promote) {
        m.kickoffAt = now;
        this.startMatch(m, now);
      }
      liveCount = this.live().length;
    }
    // Top up upcoming supply within a 2h window.
    const upcomingSoon = this.upcoming().filter((m) => m.kickoffAt - now < 2 * 3600_000).length;
    if (upcomingSoon < SIM.UPCOMING_TARGET) {
      this.appendFixtures(SIM.UPCOMING_TARGET - upcomingSoon, now);
    }
  }

  /** Generate fresh exhibition fixtures using deterministic team pairings. */
  private appendFixtures(count: number, now: number): void {
    for (let i = 0; i < count; i++) {
      const seq = this.seqCounter++;
      const rng = rngFor(hashString(`fixture-${seq}`), 1);
      const teams = TEAMS.map((t) => t.id);
      const hi = Math.floor(rng() * teams.length);
      let ai = Math.floor(rng() * teams.length);
      if (ai === hi) ai = (ai + 1) % teams.length;
      const kickoffAt = now + SIM.STAGGER_MS * (i + 1);
      const id = `sim-${seq}`;
      const st = this.makeState({
        id,
        stageCode: "GROUP",
        homeId: teams[hi],
        awayId: teams[ai],
        kickoffAt,
        clockStartedAt: kickoffAt,
        seedStr: id,
      });
      this.matches.set(id, st);
    }
  }

  // ----- projection to UI domain types -------------------------------------

  private statusToUi(m: SimMatchState): MatchStatus {
    switch (m.status) {
      case "UPCOMING":
        return "SCHEDULED";
      case "LIVE":
        return "LIVE";
      case "HT":
        return "HALFTIME";
      case "LIVE_2H":
        return "LIVE_2H";
      case "ET":
        return "EXTRA_TIME";
      case "PEN":
        return "PENALTIES";
      case "FINISHED":
        return "FINISHED";
      default:
        return "SCHEDULED";
    }
  }

  private venueFor(m: SimMatchState): Venue {
    // Seeded knockout matches carry a venue via id lookup; sim fixtures round-robin.
    const seed = KNOCKOUT_SEEDS.find((k) => k.id === m.id);
    if (seed) return getVenueBySlug(seed.venueSlug) ?? VENUES[0];
    // Deterministic venue from match seed.
    return VENUES[m.seed % VENUES.length];
  }

  private commentaryFor(m: SimMatchState, home: Team, away: Team): string {
    const [hs, as] = m.score;
    if (m.status === "UPCOMING") return `${home.name} face ${away.name}. Kick-off approaching.`;
    if (m.status === "HT") return `Half-time: ${home.code} ${hs}–${as} ${away.code}.`;
    if (m.status === "FINISHED") {
      if (m.penalties) return `Full-time. ${home.code} ${hs}–${as} ${away.code} (pens ${m.penalties[0]}–${m.penalties[1]}).`;
      return `Full-time: ${home.code} ${hs}–${as} ${away.code}.`;
    }
    const lead = hs > as ? `${home.name} lead` : as > hs ? `${away.name} lead` : "All square";
    const mo = m.momentum > 25 ? `${home.name} on top` : m.momentum < -25 ? `${away.name} pushing` : "end to end";
    return `${lead} ${hs}–${as} — ${mo}. ${m.minute}'`;
  }

  private toMatch(m: SimMatchState): Match {
    const home = getTeamOrThrow(m.home);
    const away = getTeamOrThrow(m.away);
    const venue = this.venueFor(m);
    const uiStatus = this.statusToUi(m);

    // Compute displayed minute (freeze at 45/90 during breaks; cap ET at 120).
    const displayMinute =
      m.status === "HT"
        ? 45
        : m.status === "FINISHED"
          ? Math.min(m.minute || 90, 120)
          : m.minute;

    // Only surface first-class UI events (goals/cards/subs/milestones) plus keep VAR-shot info out of the ticker noise.
    const uiEvents: MatchEvent[] = m.events.filter(
      (e) =>
        e.type !== "VAR" ||
        (typeof e.detail === "string" && /VAR/i.test(e.detail)),
    );

    const momentum: MomentumPoint[] = m.momentumTrail.map((p) => ({ minute: p.minute, value: p.value }));

    // justScored flag: a goal within the last simulated minute.
    const lastGoal = [...m.events].reverse().find((e) => e.type === "GOAL" || e.type === "PENALTY_GOAL");
    const justScored =
      lastGoal && this.isLive(m) && displayMinute - lastGoal.minute <= 1
        ? lastGoal.teamId === m.home
          ? "home"
          : "away"
        : null;

    const match: Match = {
      id: m.id,
      stage: STAGES[m.stageCode],
      status: uiStatus,
      minute: displayMinute,
      kickoff: new Date(m.kickoffAt).toISOString(),
      home,
      away,
      score: {
        home: m.score[0],
        away: m.score[1],
        halftimeHome: this.halftimeGoals(m, 0),
        halftimeAway: this.halftimeGoals(m, 1),
        penaltiesHome: m.penalties?.[0],
        penaltiesAway: m.penalties?.[1],
      },
      venue,
      competition: "FIFA World Cup 2026",
      round: STAGE_LABEL[STAGES[m.stageCode]],
      events: uiEvents.slice(-SIM.EVENT_CAP),
      stats: {
        home: this.teamStats(m, 0),
        away: this.teamStats(m, 1),
      },
      lineups: {
        home: this.lineup(m.home),
        away: this.lineup(m.away),
      },
      momentum,
      commentary: this.commentaryFor(m, home, away),
      justScored,
      attendance: venue.capacity - (m.seed % 4000),
      referee: REFS[m.seed % REFS.length],
    };
    return match;
  }

  private halftimeGoals(m: SimMatchState, side: 0 | 1): number | undefined {
    if (m.status === "UPCOMING" || m.status === "LIVE") return undefined;
    return m.events.filter(
      (e) => e.teamId === (side === 0 ? m.home : m.away) && (e.type === "GOAL" || e.type === "PENALTY_GOAL") && e.minute <= 45,
    ).length;
  }

  private teamStats(m: SimMatchState, side: 0 | 1) {
    return {
      possession: m.stats.possession[side],
      shots: m.stats.shots[side],
      shotsOnTarget: m.stats.shotsOnTarget[side],
      corners: m.stats.corners[side],
      fouls: m.stats.fouls[side],
      yellowCards: m.stats.yellow[side],
      redCards: m.stats.red[side],
      offsides: m.stats.offsides[side],
      passes: m.stats.passes[side],
      passAccuracy: m.stats.passAcc[side],
      xg: m.stats.xG[side],
      saves: m.stats.saves[side],
    };
  }

  private lineup(id: string) {
    const xi = getStartingXI(id);
    // Simple 4-3-3 grid mapping normalized 0..1.
    const rows: Record<string, number> = { GK: 0.06, DF: 0.28, MF: 0.55, FW: 0.82 };
    const byPos: Record<string, number> = { GK: 0, DF: 0, MF: 0, FW: 0 };
    const counts: Record<string, number> = { GK: 1, DF: 4, MF: 3, FW: 3 };
    return {
      teamId: id,
      formation: "4-3-3",
      players: xi.map((p) => {
        const idx = byPos[p.position]++;
        const n = counts[p.position];
        return {
          playerId: p.id,
          name: p.name,
          number: p.number,
          position: p.position,
          gridX: n === 1 ? 0.5 : (idx + 1) / (n + 1),
          gridY: rows[p.position],
        };
      }),
    };
  }

  // ----- snapshot (§3.7) ---------------------------------------------------

  getSnapshot(now = this.now): TournamentSnapshot {
    const live = this.live()
      .map((m) => this.toMatch(m))
      .sort((a, b) => b.minute - a.minute);
    const upcoming = this.upcoming()
      .sort((a, b) => a.kickoffAt - b.kickoffAt)
      .slice(0, 12)
      .map((m) => this.toMatch(m));
    const finished = this.finished()
      .sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0))
      .map((m) => this.toMatch(m));

    return {
      tournament: this.tournament(),
      generatedAt: new Date(now).toISOString(),
      liveMatches: live,
      upcomingMatches: upcoming,
      finishedMatches: finished,
      groups: this.groups(),
      bracket: this.bracket(),
      topScorers: this.topScorers(),
      topAssists: this.topAssists(),
      goalkeepers: this.goalkeepers(),
      playerRatings: this.playerRatings(),
      rankings: this.rankings(),
      news: this.news(now),
      venues: VENUES,
      teams: TEAMS,
    };
  }

  private tournament(): Tournament {
    return {
      id: "wc-2026",
      name: "FIFA World Cup 2026",
      season: 2026,
      logo: undefined,
      hosts: ["USA", "Canada", "Mexico"],
      startDate: "2026-06-11",
      endDate: "2026-07-19",
      currentStage: "QUARTER_FINAL",
    };
  }

  private groups(): GroupTable[] {
    return GROUP_TABLES;
  }

  private bracket(): Bracket {
    // Splice the LIVE QF3 score from its running sim state into the bracket.
    const live = new Map<string, SimMatchState>();
    for (const seed of KNOCKOUT_SEEDS) {
      const st = this.matches.get(seed.id);
      if (st) live.set(seed.id, st);
    }
    return buildBracket(live);
  }

  // ----- leaderboards (consistent with actual goals) -----------------------

  private topScorers(): ScorerLeader[] {
    const rows = [...this.scorerGoals.entries()]
      .map(([playerId, goals]) => ({ playerId, goals }))
      .sort((a, b) => b.goals - a.goals)
      .slice(0, 20);
    // If very few sim goals so far, seed a plausible baseline from stars.
    const merged = rows.length >= 10 ? rows : this.baselineScorers(rows);
    return merged.slice(0, 20).map((r, i) => {
      const player = this.playerRef.get(r.playerId);
      const team = player ? getTeamOrThrow(player.teamId) : TEAMS[0];
      return {
        rank: i + 1,
        player: player ?? placeholderPlayer(r.playerId, team.id),
        team,
        goals: r.goals,
        assists: this.scorerAssists.get(r.playerId) ?? 0,
        penalties: this.scorerPens.get(r.playerId) ?? 0,
        minutes: 180 + (hashString(r.playerId) % 300),
      } satisfies ScorerLeader;
    });
  }

  /** Blend a deterministic star baseline so the board is never empty. */
  private baselineScorers(existing: { playerId: string; goals: number }[]): { playerId: string; goals: number }[] {
    const have = new Set(existing.map((e) => e.playerId));
    const stars = [
      "p-FRA-s0",
      "p-NOR-s0",
      "p-ENG-s1",
      "p-ARG-s0",
      "p-ESP-s0",
      "p-BRA-s0",
      "p-POR-s0",
      "p-EGY-s0",
      "p-ARG-s1",
      "p-GER-s0",
      "p-NED-s0",
      "p-KOR-s0",
    ];
    const seededGoals = [6, 6, 5, 5, 4, 4, 4, 3, 3, 3, 2, 2];
    const baseline = stars
      .filter((id) => !have.has(id) && this.playerRef.has(id))
      .map((id, i) => ({ playerId: id, goals: seededGoals[i] ?? 2 }));
    return [...existing, ...baseline].sort((a, b) => b.goals - a.goals);
  }

  private topAssists(): AssistLeader[] {
    const rows = [...this.scorerAssists.entries()]
      .map(([playerId, assists]) => ({ playerId, assists }))
      .sort((a, b) => b.assists - a.assists);
    const merged =
      rows.length >= 10
        ? rows
        : [
            ...rows,
            ...["p-ESP-s1", "p-ENG-s0", "p-BEL-s0", "p-POR-s2", "p-FRA-s1", "p-GER-s1", "p-ARG-s3", "p-NED-s2", "p-NOR-s1", "p-COL-s0"]
              .filter((id) => this.playerRef.has(id))
              .map((id, i) => ({ playerId: id, assists: 5 - Math.floor(i / 2) })),
          ].sort((a, b) => b.assists - a.assists);
    return merged.slice(0, 20).map((r, i) => {
      const player = this.playerRef.get(r.playerId);
      const team = player ? getTeamOrThrow(player.teamId) : TEAMS[0];
      return {
        rank: i + 1,
        player: player ?? placeholderPlayer(r.playerId, team.id),
        team,
        assists: r.assists,
        goals: this.scorerGoals.get(r.playerId) ?? 0,
      } satisfies AssistLeader;
    });
  }

  private goalkeepers(): GoalkeeperLeader[] {
    // Deterministic Golden Glove board from the strongest keepers.
    const keepers = TEAMS.map((t) => {
      const gk = getSquad(t.id).find((p) => p.position === "GK");
      return gk ? { gk, team: t } : null;
    }).filter((x): x is { gk: Player; team: Team } => !!x);
    return keepers
      .sort((a, b) => (b.gk.rating ?? 0) - (a.gk.rating ?? 0))
      .slice(0, 15)
      .map((k, i) => {
        const h = hashString(k.gk.id);
        return {
          rank: i + 1,
          player: k.gk,
          team: k.team,
          cleanSheets: 4 - Math.floor(i / 4),
          saves: 18 - i + (h % 6),
          goalsConceded: 2 + Math.floor(i / 3),
          rating: k.gk.rating ?? 7.5,
        } satisfies GoalkeeperLeader;
      });
  }

  private playerRatings(): PlayerRatingLeader[] {
    const all = TEAMS.flatMap((t) => getSquad(t.id));
    return all
      .filter((p) => (p.rating ?? 0) > 0)
      .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
      .slice(0, 20)
      .map((p, i) => ({
        rank: i + 1,
        player: p,
        team: getTeamOrThrow(p.teamId),
        rating: p.rating ?? 7,
      }));
  }

  private rankings(): RankingRow[] {
    return [...TEAMS]
      .sort((a, b) => (a.fifaRanking ?? 999) - (b.fifaRanking ?? 999))
      .map((team, i) => {
        const h = hashString(team.code + "rank");
        const drift = (h % 5) - 2;
        return {
          rank: i + 1,
          team,
          points: Math.round((1900 - i * 12 - (h % 20)) * 10) / 10,
          previousRank: Math.max(1, i + 1 + drift),
        } satisfies RankingRow;
      });
  }

  // ----- rotating news feed ------------------------------------------------

  private news(now: number): NewsItem[] {
    const items: NewsItem[] = [];
    const nowIso = () => new Date(now - items.length * 90_000).toISOString();

    // Breaking: latest goals across live matches.
    const liveMatches = this.live();
    for (const m of liveMatches) {
      const g = [...m.events].reverse().find((e) => e.type === "GOAL" || e.type === "PENALTY_GOAL");
      if (g) {
        const home = getTeamOrThrow(m.home);
        const away = getTeamOrThrow(m.away);
        items.push({
          id: `news-goal-${m.id}-${g.id}`,
          category: "MATCH_ALERT",
          text: `GOAL! ${g.playerName ?? "Scorer"} strikes — ${home.code} ${m.score[0]}–${m.score[1]} ${away.code} (${g.minute}')`,
          timestamp: nowIso(),
          teamId: g.teamId,
        });
      }
      if (items.length >= 4) break;
    }

    // Kickoff alert for the next upcoming match.
    const next = this.upcoming().sort((a, b) => a.kickoffAt - b.kickoffAt)[0];
    if (next) {
      const home = getTeamOrThrow(next.home);
      const away = getTeamOrThrow(next.away);
      items.push({
        id: `news-ko-${next.id}`,
        category: "KICKOFF",
        text: `Up next: ${home.name} vs ${away.name} — kick-off shortly at ${this.venueFor(next).name}.`,
        timestamp: nowIso(),
      });
    }

    // Static-but-rotating editorial items (deterministic order rotated by minute).
    const editorial: Omit<NewsItem, "timestamp">[] = [
      { id: "news-qf-eng-por", category: "MATCH_ALERT", text: "Quarter-final live: England and Portugal locked together in Boston." },
      { id: "news-ned-mar", category: "KICKOFF", text: "Netherlands face Morocco tonight in Los Angeles for the last semi-final spot." },
      { id: "news-arg-sf", category: "OFFICIAL", text: "Argentina through to the semi-finals after edging Spain 2–1." },
      { id: "news-fra-pens", category: "BREAKING", text: "France survive Brazil on penalties (4–2) to reach the last four." },
      { id: "news-golden-boot", category: "OFFICIAL", text: "Golden Boot race tightens as the knockout goals keep flowing." },
      { id: "news-weather-lax", category: "WEATHER", text: "Clear skies expected over Los Angeles for tonight's quarter-final." },
      { id: "news-injury", category: "INJURY", text: "Late fitness test passed — key forward available for the semi-finals." },
      { id: "news-transfer", category: "TRANSFER", text: "Breakout tournament star linked with a summer move to Europe's elite." },
      { id: "news-host", category: "OFFICIAL", text: "Host cities report record attendances across the quarter-final round." },
      { id: "news-var", category: "OFFICIAL", text: "VAR confirms decisive calls as officiating standards draw praise." },
      { id: "news-record", category: "BREAKING", text: "Tournament on course for a record goals-per-game average." },
      { id: "news-final-venue", category: "OFFICIAL", text: "The final returns to New York New Jersey Stadium on July 19." },
    ];
    const rot = Math.floor(now / 60_000) % editorial.length;
    const rotated = [...editorial.slice(rot), ...editorial.slice(0, rot)];
    for (const e of rotated) {
      items.push({ ...e, timestamp: nowIso() });
      if (items.length >= 16) break;
    }
    return items.slice(0, 16);
  }

  // ----- fine-grained accessors -------------------------------------------

  getMatchById(id: string): Match | null {
    const m = this.matches.get(id);
    return m ? this.toMatch(m) : null;
  }
}

// ---------------------------------------------------------------------------
// Module-level helpers
// ---------------------------------------------------------------------------

const REFS = [
  "Szymon Marciniak",
  "Daniele Orsato",
  "Clément Turpin",
  "Anthony Taylor",
  "Facundo Tello",
  "Wilton Sampaio",
  "Slavko Vinčić",
  "César Ramos",
];

const TEAM_BY_ID: Record<string, Team> = Object.fromEntries(TEAMS.map((t) => [t.id, t]));
function getTeamOrThrow(id: string): Team {
  return TEAM_BY_ID[id] ?? TEAMS[0];
}

function placeholderPlayer(id: string, teamId: string): Player {
  return { id, name: "Player", teamId, number: 0, position: "FW", rating: 7 };
}

/** Local 1-dp rounder (kept module-local to avoid churn in the model import list). */
function round1Local(n: number): number {
  return Math.round(n * 10) / 10;
}
