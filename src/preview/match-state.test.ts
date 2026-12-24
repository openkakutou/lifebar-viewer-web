import { describe, expect, it } from "vitest";
import {
  HIT_REACTION_TICKS,
  MESSAGE_KINDS,
  type MatchControls,
  buildMatchState,
  defaultMatchControls,
  hitSide,
  sendMessage,
  setComboHits,
} from "./match-state.ts";

const FACE = 28;
const noFeatures = {
  guard: false,
  stun: false,
  redLife: false,
  action: true,
};

function controls(
  change: (c: MatchControls) => void = () => {},
): MatchControls {
  const c = defaultMatchControls();
  change(c);
  return c;
}

describe("the calls of a round and the mode sections", () => {
  it("says the draw limit is reached only while the final round's call plays", () => {
    const final = buildMatchState(
      controls((c) => {
        c.round = 2;
        c.sides[0].roundsWon = 1;
        c.sides[1].roundsWon = 1;
        c.call = { name: "final", startTick: 0 };
      }),
      noFeatures,
      0,
      FACE,
    );
    const other = buildMatchState(
      controls((c) => {
        c.call = { name: "round", startTick: 0 };
      }),
      noFeatures,
      0,
      FACE,
    );

    expect(final.calls[0].call).toBe(1);
    expect(final.draws).toBe(1);
    expect(final.maxDraws).toEqual([1, 1]);
    expect(other.maxDraws).toEqual([-1, -1]);
    expect(final.persistRounds).toBe(false);
  });

  it("goes to the library's state: the mode, the wins in a row, the time, the match number, the scores and the AI levels", () => {
    const state = buildMatchState(
      controls((c) => {
        c.gameMode = "versus";
        c.winCounts = [3, 1];
        c.elapsedSeconds = 75;
        c.matchNo = 3;
        c.scores = [10, 20];
        c.aiLevels = [0, 6];
      }),
      noFeatures,
      0,
      FACE,
    );

    expect(state.mode).toBe("versus");
    expect(state.winCounts).toEqual([3, 1]);
    expect(state.elapsedTicks).toBe(4500);
    expect(state.matchNo).toBe(3);
    expect(state.scores).toEqual([10, 20]);
    expect(state.aiLevels).toEqual([0, 6]);
    expect(
      buildMatchState(defaultMatchControls(), noFeatures, 0, FACE).mode,
    ).toBe("");
  });
});

describe("defaultMatchControls", () => {
  it("looks like the middle of a match: both sides hurt, one round won, a combo, no call", () => {
    const c = defaultMatchControls();
    expect(c.mode).toBe("single");
    expect(c.sides[0].life).toBeGreaterThan(c.sides[1].life);
    expect(c.sides[1].life).toBeGreaterThan(0);
    expect(c.sides[0].life).toBeLessThan(100);
    expect(c.sides[0].roundsWon + c.sides[1].roundsWon).toBe(1);
    expect(c.round).toBe(2);
    expect(c.noTimeLimit).toBe(false);
    expect(c.sides[0].comboHits + c.sides[1].comboHits).toBeGreaterThan(1);
    expect(c.call).toBeNull();
  });
});

describe("buildMatchState", () => {
  it("turns life and power percentages into points of their caps", () => {
    const c = controls((x) => {
      x.sides[0].life = 70;
      x.sides[0].power = 1500;
    });
    const state = buildMatchState(c, noFeatures, 0, FACE);
    const fighter = state.sides[0].fighters[0];
    expect(fighter.life).toBe(700);
    expect(fighter.lifeMax).toBe(1000);
    expect(fighter.power).toEqual({ value: 1500, max: 3000 });
  });

  it("gives a side as many fighters as its team has, with their names", () => {
    const c = controls((x) => {
      x.mode = "simul";
      x.size = 3;
      x.sides[1].names = ["P", "Q", "R", "S"];
    });
    const state = buildMatchState(c, noFeatures, 0, FACE);
    expect(state.sides[1].team).toEqual({ mode: "simul", size: 3 });
    expect(state.sides[1].fighters.slice(0, 3).map((f) => f.name)).toEqual([
      "P",
      "Q",
      "R",
    ]);
    expect(state.sides[1].sharedPower).toBe(true);
  });

  it("lists the members of a turns side and keeps the first on the field", () => {
    const c = controls((x) => {
      x.mode = "turns";
      x.size = 2;
      x.sides[0].names = ["A", "B", "C", "D"];
    });
    const state = buildMatchState(c, noFeatures, 0, FACE);
    expect(state.sides[0].team).toEqual({ mode: "turns", size: 2 });
    expect(state.sides[0].members.slice(0, 2).map((m) => m.name)).toEqual([
      "A",
      "B",
    ]);
    expect(state.sides[0].out).toBe(0);
    expect(state.sides[0].fighters[0].name).toBe("A");
  });

  it("is a one against one fight whatever the size was before the mode changed", () => {
    const c = controls((x) => {
      x.mode = "single";
      x.size = 4;
    });
    expect(buildMatchState(c, noFeatures, 0, FACE).sides[0].team).toEqual({
      mode: "single",
      size: 1,
    });
  });

  it("has no time limit as the library says it, -1 seconds", () => {
    const c = controls((x) => {
      x.noTimeLimit = true;
      x.seconds = 33;
    });
    expect(buildMatchState(c, noFeatures, 0, FACE).seconds).toBe(-1);
    c.noTimeLimit = false;
    expect(buildMatchState(c, noFeatures, 0, FACE).seconds).toBe(33);
  });

  it("lists each round won with its kind and whether it was perfect", () => {
    const c = controls((x) => {
      x.sides[0].roundsWon = 2;
      x.sides[0].winKind = "hyper";
      x.sides[0].perfect = true;
      x.sides[1].roundsWon = 0;
    });
    const state = buildMatchState(c, noFeatures, 0, FACE);
    expect(state.wins[0]).toEqual([
      { type: 2, perfect: true },
      { type: 2, perfect: true },
    ]);
    expect(state.wins[1]).toEqual([]);
  });

  it("shows a combo counter only from two hits", () => {
    const c = controls((x) => {
      x.sides[0].comboHits = 5;
      x.sides[1].comboHits = 1;
    });
    const state = buildMatchState(c, noFeatures, 0, FACE);
    expect(state.combos[0]).toMatchObject({ shown: true, hits: 5, x: 0 });
    expect(state.combos[1].shown).toBe(false);
  });

  it("plays a call from the tick it was started, in the slot of its kind", () => {
    const c = controls((x) => {
      x.call = { name: "dko", startTick: 100 };
    });
    const state = buildMatchState(c, noFeatures, 112, FACE);
    expect(state.calls).toEqual([
      { call: 0, elapsed: 0 },
      { call: 0, elapsed: 0 },
      { call: 4, elapsed: 12 },
      { call: 0, elapsed: 0 },
    ]);
  });

  it("maps every call to the library's number", () => {
    const numberOf = (name: MatchControls["call"]) => {
      const c = controls((x) => {
        x.call = name;
      });
      const calls = buildMatchState(c, noFeatures, 0, FACE).calls;
      return calls.find((shown) => shown.call !== 0)?.call;
    };
    expect(numberOf({ name: "round", startTick: 0 })).toBe(1);
    expect(numberOf({ name: "fight", startTick: 0 })).toBe(2);
    expect(numberOf({ name: "ko", startTick: 0 })).toBe(3);
    expect(numberOf({ name: "dko", startTick: 0 })).toBe(4);
    expect(numberOf({ name: "timeover", startTick: 0 })).toBe(5);
    expect(numberOf({ name: "win", startTick: 0 })).toBe(6);
    expect(numberOf({ name: "draw", startTick: 0 })).toBe(7);
  });

  it("names the winning team for a win call", () => {
    const c = controls((x) => {
      x.mode = "simul";
      x.size = 2;
      x.winner = 1;
      x.sides[1].names = ["Ren", "Sui", "Tao", "Uma"];
      x.call = { name: "win", startTick: 0 };
    });
    const state = buildMatchState(c, noFeatures, 3, FACE);
    expect(state.winner).toBe(1);
    expect(state.winnerNames).toEqual(["Ren", "Sui"]);
  });

  it("gives guard, stun and red life only to a lifebar that has them", () => {
    const c = controls((x) => {
      x.sides[0].life = 50;
      x.sides[0].guard = 80;
      x.sides[0].stun = 10;
      x.sides[0].redLife = 20;
    });
    const without = buildMatchState(c, noFeatures, 0, FACE).sides[0]
      .fighters[0];
    expect(without.guard.on).toBe(false);
    expect(without.stun.on).toBe(false);
    expect(without.redLifeOn).toBe(false);

    const withAll = buildMatchState(
      c,
      { guard: true, stun: true, redLife: true, action: true },
      0,
      FACE,
    ).sides[0].fighters[0];
    expect(withAll.guard).toEqual({ on: true, points: 800, max: 1000 });
    expect(withAll.stun).toEqual({ on: true, points: 100, max: 1000 });
    // The red life is life that can be won back: never under the life itself.
    expect(withAll.redLife).toBe(500);
    expect(withAll.redLifeOn).toBe(true);
  });

  it("gives every portrait the size asked for, so a face is drawn wherever the lifebar puts one", () => {
    const state = buildMatchState(controls(), noFeatures, 0, 50);
    expect(state.faces).toHaveLength(16);
    for (const face of state.faces) {
      expect(face.size).toEqual([50, 50]);
    }
  });
});

describe("hitSide", () => {
  it("takes 20 percent of life, never below zero", () => {
    const c = controls((x) => {
      x.sides[0].life = 50;
      x.sides[1].life = 10;
    });
    hitSide(c, 0, 0);
    hitSide(c, 1, 0);
    expect(c.sides[0].life).toBe(30);
    expect(c.sides[1].life).toBe(0);
  });
});

describe("a hit's reaction", () => {
  it("keeps the fighter in its hit reaction for a time, as the engine's getHit does", () => {
    const c = defaultMatchControls();
    hitSide(c, 0, 100);

    const during = buildMatchState(
      c,
      noFeatures,
      100 + HIT_REACTION_TICKS - 1,
      FACE,
    );
    const after = buildMatchState(
      c,
      noFeatures,
      100 + HIT_REACTION_TICKS,
      FACE,
    );

    // HitYes is 2, and 0 lets a drop in life stand for a hit (HitFromLife).
    expect(during.sides[0].fighters[0].hit).toBe(2);
    expect(during.sides[1].fighters[0].hit).toBe(0);
    expect(after.sides[0].fighters[0].hit).toBe(0);
  });

  it("puts every member of a team in the reaction of its side", () => {
    const c = controls((x) => {
      x.mode = "simul";
      x.size = 2;
    });
    hitSide(c, 1, 5);

    const state = buildMatchState(c, noFeatures, 6, FACE);

    expect(state.sides[1].fighters.slice(0, 2).map((f) => f.hit)).toEqual([
      2, 2,
    ]);
  });

  it("is not in the reaction before any hit", () => {
    const state = buildMatchState(defaultMatchControls(), noFeatures, 3, FACE);

    expect(state.sides.flatMap((s) => s.fighters.map((f) => f.hit))).toEqual(
      new Array(8).fill(0),
    );
  });
});

describe("the combo's damage and shakes", () => {
  it("gives the damage as a percent of the life cap the engine would have", () => {
    const c = controls((x) => {
      x.sides[0].comboHits = 5;
    });

    const combo = buildMatchState(c, noFeatures, 0, FACE).combos[0];

    // 5 hits of 30 on a life of 1000: 150 points, 15 percent.
    expect(combo.damage).toBe(150);
    expect(combo.percent).toBe(15);
  });

  it("counts the ticks since the hit count changed, that tick being 1, for the shakes", () => {
    const c = defaultMatchControls();
    setComboHits(c, 1, 7, 50);

    const at = (tick: number) =>
      buildMatchState(c, noFeatures, tick, FACE).combos[1].changed;

    expect([at(50), at(51), at(70)]).toEqual([1, 2, 21]);
    expect(buildMatchState(c, noFeatures, 70, FACE).combos[0].changed).toBe(0);
  });

  it("does not restart the shakes when the same count is written again", () => {
    const c = defaultMatchControls();
    setComboHits(c, 0, 9, 10);
    setComboHits(c, 0, 9, 40);

    expect(buildMatchState(c, noFeatures, 40, FACE).combos[0].changed).toBe(31);
  });
});

describe("the [Action] messages", () => {
  it("starts a match with none", () => {
    expect(defaultMatchControls().messages).toEqual([[], []]);
  });

  it("gives the library each side's messages as events, with the sprite and the time the stock action.zss sends", () => {
    const controls = defaultMatchControls();
    controls.messages = [
      [{ id: "firstAttack", startTick: 600 }],
      [
        { id: "danger", startTick: 700 },
        { id: "winPerfect", startTick: 710 },
      ],
    ];

    const { messages } = buildMatchState(controls, noFeatures, 720, 40);

    expect(messages).toHaveLength(2);
    expect(messages[0]).toHaveLength(1);
    expect(messages[0][0]).toMatchObject({
      start: 600,
      hasSprite: true,
      sprite: [401, 0],
      timeMul: 1,
      notTop: false,
      hasAnim: false,
    });
    expect(
      messages[1].map((m: { sprite: number[]; timeMul: number }) => [
        m.sprite,
        m.timeMul,
      ]),
    ).toEqual([
      [[405, 0], 2],
      [[415, 0], 3],
    ]);
  });

  it("keeps every message of the stock list on its own sprite group", () => {
    const groups = MESSAGE_KINDS.map((kind) => [kind.id, kind.group]);

    expect(groups).toEqual([
      ["firstAttack", 401],
      ["counterHit", 402],
      ["technical", 403],
      ["reversal", 404],
      ["parry", 423],
      ["justDefend", 424],
      ["danger", 405],
      ["dizzy", 406],
      ["guardBreak", 422],
      ["partnerDown", 418],
      ["combo3", 407],
      ["combo5", 408],
      ["combo10", 409],
      ["combo15", 410],
      ["combo20", 411],
      ["combo25", 412],
      ["winClutch", 425],
      ["winPerfect", 415],
      ["winHyper", 414],
      ["winSpecial", 413],
    ]);
  });
});

describe("sendMessage", () => {
  it("adds the message to the side's round, in the order sent", () => {
    const controls = defaultMatchControls();

    sendMessage(controls, 0, "danger", 100);
    sendMessage(controls, 0, "dizzy", 120);

    expect(controls.messages[0]).toEqual([
      { id: "danger", startTick: 100 },
      { id: "dizzy", startTick: 120 },
    ]);
    expect(controls.messages[1]).toEqual([]);
  });

  it("forgets the messages that left the screen long ago, so the library does not replay them for ever", () => {
    const controls = defaultMatchControls();
    sendMessage(controls, 1, "danger", 100);
    sendMessage(controls, 1, "dizzy", 1000);

    sendMessage(controls, 1, "parry", 1100);

    expect(controls.messages[1].map((m) => m.id)).toEqual(["dizzy", "parry"]);
  });
});

describe("holding the messages", () => {
  it("leaves the time to the lifebar's displaytime unless asked to hold", () => {
    const given = defaultMatchControls();
    given.messages = [[{ id: "danger", startTick: 10 }], []];

    expect(buildMatchState(given, noFeatures, 20, 40).messages[0][0].time).toBe(
      0,
    );
  });

  it("holds each message for half a minute, whatever its time multiplier, when asked to", () => {
    const given = defaultMatchControls();
    given.holdMessages = true;
    given.messages = [[{ id: "danger", startTick: 10 }], []];

    const message = buildMatchState(given, noFeatures, 20, 40).messages[0][0];

    expect(message.time).toBe(900);
    expect(message.timeMul).toBe(2);
  });
});
