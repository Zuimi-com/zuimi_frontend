/** Records how Zuimi is used. The website and the mobile app share this file, so change both copies together.
 * Nothing here may ever interrupt what the person is doing: every failure is silent. */
export type Platform = "web" | "android" | "ios";
export type Kind = "screen" | "trailer" | "film" | "film_purchase" | "token_purchase";
type Details = Record<string, unknown>;
export type InsightEvent = {
  key: string;
  visit: string;
  kind: Kind;
  screen?: string;
  film?: string;
  seconds: number;
  reached?: number;
  length?: number;
  details: Details;
  at: string;
};
type Subject = Pick<InsightEvent, "kind" | "screen" | "film">;
type Patch = Partial<Pick<InsightEvent, "reached" | "length" | "details">>;
/** null: not asked yet. Only a yes lets anything be recorded, sent or given an ID. */
export type Choice = "yes" | "no" | null;
export type Saved = { choice: Choice; visitor?: string; visit?: string; seenAt?: number; queue?: InsightEvent[] };
export type Batch = { visitor: string; platform: Platform; sent_at: string; agreed: true; events: InsightEvent[] };
/** status 0 means the request never got an answer. */
export type Answer = { status: number; tracking?: boolean };
type Environment = {
  platform: Platform;
  now: () => number;
  uuid: () => string;
  save: (state: Saved) => void;
  post: (batch: Batch) => Promise<Answer>;
};

export const TICK_MS = 5_000;
const NEW_VISIT_MS = 30 * 60_000;
/** A computer that slept between two ticks was not being used. */
const LONGEST_STEP_MS = 3 * TICK_MS;
const SEND_NEWS_MS = 5_000;
const SEND_GROWTH_MS = 60_000;
const MOST_KEPT = 300;
/** Signed-out devices may send no more than this at once. */
const BATCH = 10;
/** Shorter than this is a page passing through on the way to another. */
const SHORTEST_SECONDS = 0.3;

export type Live = {
  /** Time so far, without the time out of view. */
  seconds: () => number;
  update: (patch: Patch) => void;
  pause: () => void;
  resume: () => void;
  snapshot: () => InsightEvent;
  end: () => void;
};

export function createRecorder(environment: Environment, saved: Partial<Saved> = {}) {
  const { platform, now, uuid } = environment;
  let choice: Choice = null;
  let visitor = uuid();
  let visit = uuid();
  let seenAt = now();
  let visible = true;
  let hasNews = false;
  let lastSent = now();
  let sending: Promise<void> | null = null;
  const queue = new Map<string, InsightEvent>();
  const running = new Set<{ settle: () => void; store: () => void; renew: () => void; restart: () => void }>();
  const watchers = new Set<() => void>();

  const isOff = () => choice !== "yes";
  const save = () => environment.save(isOff() ? { choice } : { choice, visitor, visit, seenAt, queue: [...queue.values()] });
  const freshVisit = () => {
    if (now() - seenAt < NEW_VISIT_MS) return false;
    visit = uuid();
    return true;
  };

  function put(event: InsightEvent) {
    if (isOff()) return;
    queue.set(event.key, event);
    while (queue.size > MOST_KEPT) queue.delete(queue.keys().next().value as string);
  }

  /** Follows something until end(). A player counts when it plays, anything else while it is in view. */
  function start(subject: Subject, details: Details = {}): Live {
    freshVisit();
    seenAt = now();
    let event: InsightEvent = { ...subject, key: uuid(), visit, seconds: 0, details, at: new Date(now()).toISOString() };
    // Opening a trailer that never starts is worth knowing about.
    const isPlay = subject.kind === "trailer" || subject.kind === "film";
    let active = !isPlay;
    let ended = false;
    // What began before the yes is never recorded, apart from the rest of the time on that screen.
    let allowed = !isOff();
    const begun = now();
    let from = begun;
    const settle = () => {
      if (ended) return;
      const step = Math.min(now() - from, LONGEST_STEP_MS);
      from = now();
      if (active && (visible || isPlay) && step > 0) event = { ...event, seconds: event.seconds + step / 1000 };
    };
    const store = () => {
      if (allowed) put({ ...event, seconds: Math.round(event.seconds * 10) / 10 });
    };
    const finish = () => {
      store();
      hasNews = true;
      save();
    };
    const entry = {
      settle,
      store,
      /** Coming back the next day is another look at the same screen. */
      renew: () => {
        if (event.kind !== "screen") return;
        event = { ...event, key: uuid(), visit, seconds: 0, at: new Date(now()).toISOString() };
        allowed = !isOff();
      },
      restart: () => {
        settle();
        allowed = false;
        entry.renew();
      },
    };
    running.add(entry);
    return {
      seconds: () => {
        settle();
        return Math.round(event.seconds * 10) / 10;
      },
      update: (patch) => {
        settle();
        event = { ...event, ...patch, details: { ...event.details, ...patch.details } };
        // A payment can be answered after its screen has closed.
        if (ended) finish();
      },
      pause: () => {
        settle();
        active = false;
      },
      resume: () => {
        settle();
        active = true;
      },
      snapshot: () => {
        settle();
        return event;
      },
      end: () => {
        if (ended) return;
        settle();
        ended = true;
        running.delete(entry);
        const lasted = isPlay ? (now() - begun) / 1000 : event.seconds;
        if (lasted < SHORTEST_SECONDS && !event.details.outside) return;
        finish();
      },
    };
  }

  const settleAll = () => running.forEach((entry) => entry.settle());

  async function send() {
    while (queue.size && !isOff()) {
      const events = [...queue.values()].slice(0, BATCH);
      const from = visitor;
      const answer = await environment
        .post({ visitor, platform, sent_at: new Date(now()).toISOString(), agreed: true, events })
        .catch((): Answer => ({ status: 0 }));
      if (from !== visitor) return;
      const refused = [400, 403, 404, 413].includes(answer.status);
      if (answer.status !== 200 && !refused) return save();
      // An event that grew while it was on its way has to go again.
      for (const event of events) if (queue.get(event.key) === event) queue.delete(event.key);
      if (answer.tracking === false) return setChoice("no");
      save();
    }
  }

  /** Sends what is waiting. Resolves when it has been tried. */
  function flush(): Promise<void> {
    lastSent = now();
    hasNews = false;
    sending ??= send().finally(() => {
      sending = null;
    });
    return sending;
  }

  function setChoice(value: Choice) {
    const wasOff = isOff();
    choice = value;
    if (isOff()) queue.clear();
    if (isOff() !== wasOff) running.forEach((entry) => entry.restart());
    save();
    watchers.forEach((watcher) => watcher());
  }

  /** Brings back what this device kept. What was kept without a yes is left behind. */
  function restore(earlier: Partial<Saved>) {
    if (earlier.choice === "yes") {
      visitor = earlier.visitor || visitor;
      if (earlier.visit && now() - (earlier.seenAt ?? 0) < NEW_VISIT_MS) visit = earlier.visit;
    }
    setChoice(earlier.choice ?? null);
    earlier.queue?.forEach(put);
    save();
  }
  restore(saved);

  return {
    start,
    flush,
    put: (event: InsightEvent) => {
      put(event);
      hasNews = true;
      save();
    },
    /** For storage that answers after the app has started. */
    restore,
    choice: () => choice,
    isOff,
    setChoice,
    /** Calls back whenever the choice may have changed. Returns how to stop. */
    watch(watcher: () => void) {
      watchers.add(watcher);
      return () => void watchers.delete(watcher);
    },
    /** Call every TICK_MS. */
    tick() {
      settleAll();
      if (visible) {
        seenAt = now();
        running.forEach((entry) => entry.store());
        if (running.size && !isOff()) save();
      }
      if (queue.size && now() - lastSent >= (hasNews ? SEND_NEWS_MS : SEND_GROWTH_MS)) void flush();
    },
    /** The app went to the background, or came back. */
    setVisible(value: boolean) {
      if (value === visible) return;
      settleAll();
      if (!value) {
        running.forEach((entry) => entry.store());
        seenAt = now();
        visible = false;
        save();
        void flush();
        return;
      }
      visible = true;
      if (freshVisit()) running.forEach((entry) => entry.renew());
      seenAt = now();
    },
    /** The next person on this device must not be mixed up with this one, and answers for themselves.
     * Send what is waiting first. */
    forget() {
      visitor = uuid();
      visit = uuid();
      seenAt = now();
      setChoice(null);
    },
  };
}

export type Recorder = ReturnType<typeof createRecorder>;

const FINISHED = 0.95;

export type PlayState = "playing" | "paused" | "loading";
export type Play = ReturnType<typeof trackPlay>;
/** A trailer or a film. Call sample() while it plays and whenever its state changes. */
export function trackPlay(recorder: Recorder, kind: "trailer" | "film", film: string) {
  const live = recorder.start({ kind, film });
  let reached = 0;
  let pauses = 0;
  let replays = 0;
  let wasPlaying = false;
  let finished = false;
  return {
    sample(position: number, length: number, state: PlayState) {
      // Waiting for the network is neither watching nor a pause.
      if (state === "loading") return live.pause();
      const playing = state === "playing";
      if (playing) live.resume();
      else live.pause();
      const known = Number.isFinite(length) && length > 0;
      if (known && position >= length * FINISHED) finished = true;
      else if (finished && playing && known && position < length / 2) {
        replays += 1;
        finished = false;
      } else if (wasPlaying && !playing) pauses += 1;
      wasPlaying = playing;
      if (playing || finished) reached = Math.max(reached, position);
      if (known) live.update({ reached: Math.min(reached, length), length, details: { pauses, replays } });
    },
    /** It opened on another site, where nothing more can be seen. */
    outside: () => live.update({ details: { outside: true } }),
    end: live.end,
  };
}

export type FilmPurchase = ReturnType<typeof trackFilmPurchase>;
export function trackFilmPurchase(recorder: Recorder, film: string) {
  const live = recorder.start({ kind: "film_purchase", film }, { result: "left" });
  return {
    shortOfTokens: (short: boolean) => live.update({ details: { short_of_tokens: short } }),
    result: (result: "bought" | "failed") => live.update({ details: { result } }),
    end: live.end,
  };
}

const STEPS = ["opened", "amount", "method", "checkout"];

export type TokenPurchase = ReturnType<typeof trackTokenPurchase>;
/** The buy tokens screen. Never pass anything about a card: Paystack's page takes those, and we cannot see it. */
export function trackTokenPurchase(recorder: Recorder, film?: string) {
  const live = recorder.start({ kind: "token_purchase", ...(film ? { film } : {}) }, { step: "opened" });
  const references: string[] = [];
  let step = 0;
  let changes = 0;
  let errors = 0;
  let firstInput: number | undefined;
  let decided: number | undefined;
  const reach = (name: string) => {
    step = Math.max(step, STEPS.indexOf(name));
    return { step: STEPS[step] };
  };
  const refer = (reference: string) => {
    if (references.length < 10) references.push(reference);
    return { references: [...references] };
  };
  return {
    typed(amountNaira: number) {
      firstInput ??= live.seconds();
      changes += 1;
      const amount = amountNaira > 0 ? { amount: amountNaira, ...reach("amount") } : {};
      live.update({ details: { first_input: firstInput, changes, ...amount } });
    },
    choseToPay: () => live.update({ details: reach("method") }),
    confirmed() {
      decided ??= live.seconds();
      live.update({ details: { decided } });
    },
    /** Paystack's page is opening. Time there is not time on our screen. */
    left(reference: string) {
      live.update({ details: { ...reach("checkout"), ...refer(reference) } });
      live.pause();
    },
    cameBack(secondsAway: number) {
      const before = Number(live.snapshot().details.checkout_seconds ?? 0);
      live.update({ details: { checkout_seconds: before + secondsAway } });
      live.resume();
    },
    askedSomeone: (reference: string) => live.update({ details: { asked_someone: true, ...refer(reference) } }),
    failed() {
      errors += 1;
      live.update({ details: { errors } });
    },
    snapshot: live.snapshot,
    end: live.end,
  };
}
