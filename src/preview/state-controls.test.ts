import { type Mock, beforeEach, describe, expect, it, vi } from "vitest";
import { createAppShortcutManager } from "../shortcuts/app-shortcut-manager.ts";
import {
  HIT_REACTION_TICKS,
  type MatchControls,
  defaultMatchControls,
} from "./match-state.ts";
import {
  type StateControlsHandle,
  type StateControlsOptions,
  renderStateControls,
} from "./state-controls.ts";

let root: HTMLElement;
let controls: MatchControls;
let changed: Mock<() => void>;

let prepared: string[];
let preparedMessages: string[];

function render(
  features = { guard: false, stun: false, redLife: false, action: true },
  tick = 40,
  shortcutManager?: StateControlsOptions["shortcutManager"],
): StateControlsHandle {
  const options: StateControlsOptions = {
    shortcutManager,
    controls,
    features,
    currentTick: () => tick,
    prepareCall: (name) => prepared.push(name),
    prepareMessage: (side, id) => preparedMessages.push(`${side}:${id}`),
    onChange: changed,
  };
  return renderStateControls(root, options);
}

function control(name: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(`[data-control="${name}"]`);
  if (found === null) throw new Error(`no control ${name}`);
  return found;
}

function slide(name: string, value: number): void {
  control(name).dispatchEvent(
    new CustomEvent("wuik-input", { detail: { value }, bubbles: true }),
  );
}

function choose(name: string, value: string): void {
  control(name).dispatchEvent(
    new CustomEvent("wuik-change", { detail: { value }, bubbles: true }),
  );
}

function memory(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
    clear: () => data.clear(),
    key: () => null,
    get length() {
      return data.size;
    },
  };
}

beforeEach(() => {
  root = document.createElement("div");
  controls = defaultMatchControls();
  prepared = [];
  preparedMessages = [];
  changed = vi.fn<() => void>();
});

describe("renderStateControls", () => {
  it("starts every slider at the value of the controls", () => {
    render();
    expect(control("life-0").getAttribute("value")).toBe(
      String(controls.sides[0].life),
    );
    expect(control("seconds").getAttribute("value")).toBe(
      String(controls.seconds),
    );
  });

  it("sets a side's life from its slider and tells the preview at once", () => {
    render();
    slide("life-1", 33);
    expect(controls.sides[1].life).toBe(33);
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it("takes a fifth of a side's life with its Hit button and moves the slider to match", () => {
    controls.sides[0].life = 70;
    render();
    control("hit-0").click();
    expect(controls.sides[0].life).toBe(50);
    expect(control("life-0").getAttribute("value")).toBe("50");
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it("keeps the hit side in its hit reaction from the tick the Hit button was pressed at", () => {
    render(undefined, 120);

    control("hit-1").click();

    expect(controls.hitUntil[1]).toBe(120 + HIT_REACTION_TICKS);
    expect(controls.hitUntil[0]).toBe(0);
  });

  it("restarts the combo's shakes at the tick its count was changed, not when it is set to the same count", () => {
    render(undefined, 90);

    slide("combo-0", 12);
    slide("combo-0", 12);
    render(undefined, 95);
    slide("combo-1", 5);

    expect(controls.comboChangedAt).toEqual([90, 95]);
  });

  it("sets power to a level's first point with the level buttons", () => {
    render();
    control("power-level-1-2").click();
    expect(controls.sides[1].power).toBe(2000);
    expect(control("power-1").getAttribute("value")).toBe("2000");
  });

  it("ignores the seconds while there is no time limit", () => {
    render();
    control("no-time-limit").dispatchEvent(
      new CustomEvent("wuik-change", { detail: { checked: true } }),
    );
    expect(controls.noTimeLimit).toBe(true);
    expect(control("seconds").hasAttribute("disabled")).toBe(true);
  });

  it("sets the round, the rounds won with their kind, and the combo", () => {
    render();
    choose("round", "3");
    choose("wins-1", "2");
    choose("win-kind-1", "cheese");
    slide("combo-0", 12);
    expect(controls.round).toBe(3);
    expect(controls.sides[1].roundsWon).toBe(2);
    expect(controls.sides[1].winKind).toBe("cheese");
    expect(controls.sides[0].comboHits).toBe(12);
  });

  it("plays a call from the tick it was pressed at", () => {
    render(undefined, 77);
    control("call-ko").click();
    expect(controls.call).toEqual({ name: "ko", startTick: 77 });
    control("call-ko").click();
    expect(controls.call).toEqual({ name: "ko", startTick: 77 });
    expect(changed).toHaveBeenCalledTimes(2);
    control("call-clear").click();
    expect(controls.call).toBeNull();
  });

  it("has the call prepared before it starts, so its sprites are ready when it plays", () => {
    render();
    control("call-dko").click();
    expect(prepared).toEqual(["dko"]);
  });

  it("plays the single and the final round's calls with the state the library needs for them", () => {
    render();
    controls.round = 4;

    control("call-single").click();
    expect([controls.round, controls.winsNeeded, controls.call?.name]).toEqual([
      1,
      1,
      "single",
    ]);
    control("call-final").click();
    expect([controls.round, controls.winsNeeded, controls.call?.name]).toEqual([
      2,
      2,
      "final",
    ]);
    expect(controls.sides.map((side) => side.roundsWon)).toEqual([1, 1]);
    control("call-round").click();
    expect(controls.winsNeeded).toBe(2);
    expect(prepared).toEqual(["single", "final", "round"]);
  });

  it("sets the game mode and the values the mode sections show", () => {
    render();

    choose("game-mode", "versus");
    choose("win-count-1", "4");
    slide("elapsed-seconds", 75);
    choose("match-no", "3");
    slide("score-1", 4200);
    choose("ai-level-0", "5");

    expect(controls.gameMode).toBe("versus");
    expect(controls.winCounts).toEqual([0, 4]);
    expect(controls.elapsedSeconds).toBe(75);
    expect(controls.matchNo).toBe(3);
    expect(controls.scores).toEqual([0, 4200]);
    expect(controls.aiLevels).toEqual([5, 0]);
  });

  it("offers the seven calls and the side that wins", () => {
    render();
    for (const name of [
      "round",
      "fight",
      "ko",
      "dko",
      "timeover",
      "win",
      "draw",
    ]) {
      expect(control(`call-${name}`)).toBeTruthy();
    }
    choose("winner", "1");
    expect(controls.winner).toBe(1);
  });

  it("shows guard, stun and red life only for a lifebar that has them", () => {
    render();
    expect(root.querySelector('[data-control="guard-0"]')).toBeNull();
    expect(root.querySelector('[data-control="stun-0"]')).toBeNull();
    expect(root.querySelector('[data-control="red-life-0"]')).toBeNull();

    render({ guard: true, stun: true, redLife: true, action: true });
    slide("guard-0", 40);
    slide("stun-1", 15);
    slide("red-life-0", 90);
    expect(controls.sides[0].guard).toBe(40);
    expect(controls.sides[1].stun).toBe(15);
    expect(controls.sides[0].redLife).toBe(90);
  });

  it("changes the team mode and shows the team size and the names of the members only when they count", () => {
    render();
    expect(control("size").hasAttribute("hidden")).toBe(true);
    expect(control("name-0-1").hasAttribute("hidden")).toBe(true);

    choose("mode", "simul");
    expect(controls.mode).toBe("simul");
    expect(control("size").hasAttribute("hidden")).toBe(false);

    choose("size", "3");
    expect(controls.size).toBe(3);
    expect(control("name-0-1").hasAttribute("hidden")).toBe(false);
    expect(control("name-0-2").hasAttribute("hidden")).toBe(false);
    expect(control("name-0-3").hasAttribute("hidden")).toBe(true);

    choose("mode", "single");
    expect(control("name-0-1").hasAttribute("hidden")).toBe(true);
  });

  it("renames a fighter from its text field", () => {
    render();
    control("name-1-0").dispatchEvent(
      new CustomEvent("wuik-input", {
        detail: { value: "Zed" },
        bubbles: true,
      }),
    );
    expect(controls.sides[1].names[0]).toBe("Zed");
    expect(changed).toHaveBeenCalledTimes(1);
  });
});

describe("renderStateControls, the [Action] messages", () => {
  it("sends the chosen message for a side at the preview's clock, having it prepared first", () => {
    render(undefined, 120);

    choose("message", "counterHit");
    control("message-send-1").click();

    expect(controls.messages[1]).toEqual([
      { id: "counterHit", startTick: 120 },
    ]);
    expect(controls.messages[0]).toEqual([]);
    expect(preparedMessages).toEqual(["1:counterHit"]);
    expect(changed).toHaveBeenCalled();
  });

  it("starts on First attack, and sends it for the first side", () => {
    render(undefined, 30);

    control("message-send-0").click();

    expect(controls.messages[0]).toEqual([
      { id: "firstAttack", startTick: 30 },
    ]);
  });

  it("offers every message the stock action.zss sends", () => {
    render();
    const values = Array.from(
      control("message").querySelectorAll("option"),
      (option) => option.value,
    );

    expect(values).toEqual([
      "firstAttack",
      "counterHit",
      "technical",
      "reversal",
      "parry",
      "justDefend",
      "danger",
      "dizzy",
      "guardBreak",
      "partnerDown",
      "combo3",
      "combo5",
      "combo10",
      "combo15",
      "combo20",
      "combo25",
      "winClutch",
      "winPerfect",
      "winHyper",
      "winSpecial",
    ]);
  });

  it("clears the messages of both sides", () => {
    controls.messages = [
      [{ id: "danger", startTick: 5 }],
      [{ id: "dizzy", startTick: 9 }],
    ];
    render();

    control("message-clear").click();

    expect(controls.messages).toEqual([[], []]);
    expect(changed).toHaveBeenCalled();
  });

  it("says so, and sends nothing, for a lifebar without an [Action] section", () => {
    render({ guard: false, stun: false, redLife: false, action: false });

    expect(root.querySelector(".state-controls__note")?.textContent).toBe(
      "This lifebar has no [Action] section: Ikemen GO shows no message with it.",
    );
    expect(control("message-send-0").hasAttribute("disabled")).toBe(true);
    expect(control("message-send-1").hasAttribute("disabled")).toBe(true);
    expect(control("message").hasAttribute("disabled")).toBe(true);
  });

  it("keeps the messages on screen, to place them, when asked to", () => {
    render();

    control("message-hold").dispatchEvent(
      new CustomEvent("wuik-change", { detail: { checked: true } }),
    );

    expect(controls.holdMessages).toBe(true);
    expect(changed).toHaveBeenCalled();
  });
});

describe("renderStateControls, groups", () => {
  function headings(): HTMLElement[] {
    return Array.from(
      root.querySelectorAll<HTMLElement>(".state-controls__heading"),
    );
  }

  function bodyOf(heading: HTMLElement): HTMLElement {
    const body = heading.parentElement?.querySelector<HTMLElement>(
      ".state-controls__body",
    );
    if (body === null || body === undefined) throw new Error("no body");
    return body;
  }

  it("lists the most used first: life, power, combo, messages, calls, then the rest", () => {
    render({ guard: true, stun: false, redLife: false, action: true });

    expect(headings().map((heading) => heading.dataset.group)).toEqual([
      "life",
      "power",
      "combo",
      "messages",
      "calls",
      "guard",
      "timer",
      "wins",
      "team",
    ]);
  });

  it("opens the most used groups and folds the rest", () => {
    render();

    const open = headings().map((heading) => [
      heading.dataset.group,
      heading.hasAttribute("expanded"),
      bodyOf(heading).hidden,
    ]);
    expect(open).toEqual([
      ["life", true, false],
      ["power", true, false],
      ["combo", true, false],
      ["messages", true, false],
      ["calls", true, false],
      ["timer", false, true],
      ["wins", false, true],
      ["team", false, true],
    ]);
  });

  it("makes each heading a heading of the page, a row of the kit that opens and folds its group", () => {
    render();

    for (const heading of headings()) {
      expect(heading.localName).toBe("wuik-list-row");
      expect(heading.getAttribute("heading-level")).toBe("4");
      expect(heading.hasAttribute("expandable")).toBe(true);
    }
    const timer = headings().find((h) => h.dataset.group === "timer");
    if (timer === undefined) throw new Error("no timer");
    timer.shadowRoot?.querySelector("button")?.click();
    expect(bodyOf(timer).hidden).toBe(false);
    timer.shadowRoot?.querySelector("button")?.click();
    expect(bodyOf(timer).hidden).toBe(true);
  });

  it("keeps a group's own controls when it is folded, so a value stays what it was", () => {
    render();
    slide("seconds", 12);

    const timer = headings().find((h) => h.dataset.group === "timer");
    if (timer === undefined) throw new Error("no timer");
    expect(control("seconds").getAttribute("value")).toBe("12");
    expect(bodyOf(timer).hidden).toBe(true);
  });

  describe("the hit and the message from the keyboard", () => {
    it("hits a side as its Hit button does, from the handle", () => {
      controls.sides[1].life = 70;
      const handle = render(undefined, 120);

      handle.hit(1);

      expect(controls.sides[1].life).toBe(50);
      expect(control("life-1").getAttribute("value")).toBe("50");
      expect(controls.hitUntil[1]).toBe(120 + HIT_REACTION_TICKS);
      expect(changed).toHaveBeenCalledTimes(1);
    });

    it("sends the message chosen for a side as the Send button does, from the handle", () => {
      const handle = render(undefined, 120);
      choose("message", "counterHit");
      changed.mockClear();

      const sent = handle.sendMessage(0);

      expect(sent).toBe(true);
      expect(preparedMessages).toEqual(["0:counterHit"]);
      expect(controls.messages[0]).toEqual([
        { id: "counterHit", startTick: 120 },
      ]);
      expect(changed).toHaveBeenCalledTimes(1);
    });

    it("sends nothing, and says so, for a lifebar with no [Action] section", () => {
      const handle = render({
        guard: false,
        stun: false,
        redLife: false,
        action: false,
      });

      expect(handle.sendMessage(0)).toBe(false);
      expect(preparedMessages).toEqual([]);
      expect(controls.messages).toEqual([[], []]);
    });
  });

  describe("the buttons' names and keys", () => {
    it("name the player of each Hit and Send button, as two 'Hit' buttons told a screen reader nothing", () => {
      render();
      expect(control("hit-0").getAttribute("aria-label")).toBe("Hit, Player 1");
      expect(control("hit-1").getAttribute("aria-label")).toBe("Hit, Player 2");
      expect(control("message-send-1").getAttribute("aria-label")).toBeNull();
      expect(control("message-send-1").textContent).toBe("Send for Player 2");
    });

    it("show the live key of their action, and follow a rebinding", () => {
      const manager = createAppShortcutManager(memory());
      render(undefined, 40, manager);

      expect(control("hit-0").title).toBe("Hit, Player 1 (1)");
      expect(control("hit-0").getAttribute("aria-keyshortcuts")).toBe("1");
      expect(control("message-send-0").title).toBe("Send for Player 1 (3)");
      manager.rebind("hit-1", "H");
      expect(control("hit-0").title).toBe("Hit, Player 1 (H)");
    });

    it("carry no key when the app gives no manager", () => {
      render();
      expect(control("hit-0").title).toBe("");
    });
  });

  describe("the group headings", () => {
    const headings = () => [
      ...root.querySelectorAll<HTMLElement>(
        "wuik-list-row.state-controls__heading",
      ),
    ];
    const inner = (row: HTMLElement) =>
      row.shadowRoot?.querySelector("button") as HTMLButtonElement;

    it("are one stop of the Tab key, as a list is, not one each", () => {
      render();
      const stops = headings().map((row) => inner(row).tabIndex);
      expect(stops.filter((index) => index === 0)).toHaveLength(1);
      expect(stops.filter((index) => index === -1)).toHaveLength(
        headings().length - 1,
      );
    });

    it("are walked with the arrow keys, Home and End", () => {
      document.body.appendChild(root);
      render();
      const [first, second] = headings();
      inner(first as HTMLElement).focus();
      inner(first as HTMLElement).dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "ArrowDown",
          bubbles: true,
          composed: true,
        }),
      );
      expect((second as HTMLElement).shadowRoot?.activeElement).toBe(
        inner(second as HTMLElement),
      );
      inner(second as HTMLElement).dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "End",
          bubbles: true,
          composed: true,
        }),
      );
      const lastRow = headings().at(-1) as HTMLElement;
      expect(lastRow.shadowRoot?.activeElement).toBe(inner(lastRow));
      root.remove();
    });
  });
});
