const suffixes = ["", "b", "c", "d", "e", "f"];
const fatigueTrack = ["fresh", "winded", "weary", "tired", "dazed", "unconscious"];
const woundTrack = ["light", "medium", "heavy", "incap", "dead"];

function rows(map, label, entries, capacity, fill) {
    if (!entries) return;
    for (let i = 0; i < Math.min(entries.length, capacity); i++) fill(entries[i], i);
    if (entries.length > capacity) map.warnOverflow(label, entries.length - capacity);
}

export default function page2(map) {
    const { actor } = map;
    const s = actor.system;
    const set = (name, value) => map.setCalculated(name, String(value ?? ""));
    const place = (name, x, y, width, height, value) => {
        if (value != null && value !== "" && !(typeof value === "number" && !Number.isFinite(value))) {
            map.positioned(name, 2, x, y, width, height, String(value));
        }
    };

    rows(map, "Personality traits", s.personalities, 4, (trait, i) => {
        set(`Text47${suffixes[i]}`, trait.name);
        set(`Text48${suffixes[i]}`, trait.system.score);
    });
    rows(map, "Reputations", s.reputations, 8, (rep, i) => {
        const type = rep.system.type;
        const label = globalThis.CONFIG?.ARM5E?.reputations?.[type]?.label;
        const typeName = label ? game.i18n.localize(label) : type;
        if (i < 6) {
            set(`Text49${suffixes[i]}`, rep.name);
            set(`Text50${suffixes[i]}`, typeName);
            set(`Text51${suffixes[i]}`, rep.system.score);
        } else {
            // Eight printed rows, but only the first six have widgets.
            const y = 597 - 12 * (i - 6);
            place(`Reputation ${i + 1} Name`, 245, y, 128, 10, rep.name);
            place(`Reputation ${i + 1} Type`, 384, y, 90, 10, typeName);
            place(`Reputation ${i + 1} Score`, 492, y, 32, 10, rep.system.score);
        }
    });

    const combat = s.combat;
    const qik = s.characteristics?.qik?.value;
    const dex = s.characteristics?.dex?.value;
    const str = s.characteristics?.str?.value;
    const armor = s.armor ?? [];
    place("Combat preparation", 134, 537, 340, 17, combat?.name);
    place("Armor worn", 137, 512, 320, 15, armor.filter(i => i.system.equipped).map(i => i.name).join(", "));
    place("Soak", 483, 521, 46, 15, s.vitals?.soa?.value);
    place("Armor load", 483, 475, 46, 15, armor.reduce((load, i) => load + (i.system.equipped ? i.system.load : 0), 0));

    // The modifier box describes the current preparation, which may combine weapons (e.g. a shield).
    const summary = [];
    if (combat) {
        summary.push(`Protection ${combat.prot}; Load ${combat.load}; Enc ${combat.overload}`);
        if ([qik, dex, str, combat.init, combat.overload, combat.ability, combat.atk, combat.dfn, combat.dam].every(Number.isFinite)) {
            summary.push(`Init ${qik + combat.init - combat.overload}; Atk ${dex + combat.ability + combat.atk}; Dfn ${qik + combat.ability + combat.dfn}; Dam ${str + combat.dam}`);
        }
    }
    const penalties = [];
    if (s.fatigueTotal != null) {
        const longTerm = s.fatigueLongTerm ? ` (${s.fatigueLongTerm} long-term)` : "";
        penalties.push(`Fatigue ${s.fatigueTotal}${longTerm}`);
    }
    if (s.penalties?.wounds?.total != null) penalties.push(`Wounds ${s.penalties.wounds.total}`);
    if (penalties.length) summary.push(penalties.join("; "));
    set("Text54", summary.join("\n"));

    if (s.fatigueCurrent != null) {
        // Use the prepared track, not a 1:1 level index: virtues can grant extra boxes in a level.
        let level = 0;
        for (let i = 0; i < fatigueTrack.length; i++) {
            if (s.fatigue?.[fatigueTrack[i]]?.levels?.some(box => box.state)) level = i;
        }
        place("Current fatigue level", 80.5, 398 - 12 * level, 8, 8, "X");
        const used = s.fatigueMaxLevel == null ? s.fatigueCurrent : `${s.fatigueCurrent}/${s.fatigueMaxLevel}`;
        place("Fatigue used", 180, 418, 36, 12, used);
    }

    const size = s.vitals?.siz?.value;
    const increment = Math.max(1, 5 + size);
    for (const [i, gravity] of woundTrack.entries()) {
        const y = 394 - 12 * i;
        if (Number.isFinite(size)) {
            const low = 1 + increment * i;
            const high = low + increment - 1;
            const range = gravity === "dead" ? `${low}+` : low === high ? low : `${low}-${high}`;
            place(`${gravity} wound range`, 314, y, 47, 10, range);
        }
        const wounds = s.wounds?.[gravity];
        if (!wounds?.length) continue;
        const capacity = i < 3 ? 5 : 1;
        for (let j = 0; j < Math.min(capacity, wounds.length); j++) {
            place(`${gravity} wound ${j + 1}`, 366 + 13.39 * j, y + 1, 8, 8, "X");
        }
        const count = wounds.length > capacity ? `${wounds.length} total: ` : "";
        place(`${gravity} wound notes`, 464, y, 72, 10, count + wounds.map(w => w.name).join(", "));
    }

    // Text40 (Qik), Text38 (Dex), and Text30 (Str) are shared with the characteristic fields
    // on page 1. Fill only independent weapon cells, in the gaps between printed operators.
    rows(map, "Weapons", s.weapons, 6, (weapon, i) => {
        const w = weapon.system;
        set(`Text55${suffixes[i]}`, weapon.name);
        const ab = w.ability && actor.getAbility(w.ability.key, w.ability.option);
        const ride = ab && w.horse ? Math.min(3, actor.getAbilityStats("ride").score) : 0;
        const skill = ab ? ab.system.finalScore + (w.weaponExpert ? 1 : 0) + ride : 0;
        const y = 274 - 12 * i;
        const cell = (name, x, width, value) => place(`Weapon ${i + 1} ${name}`, x, y, width, 10, value);
        cell("Initiative modifier", 163, 13, w.init);
        cell("Current encumbrance", 182, 9.5, combat?.overload);
        cell("Initiative", 198, 25, qik + w.init - combat?.overload);
        cell("Attack ability", 252.5, 14, skill);
        cell("Attack modifier", 273, 11, w.atk);
        cell("Attack", 291, 25, dex + skill + w.atk);
        cell("Defense ability", 343, 13.5, skill);
        cell("Defense modifier", 363, 11.5, w.dfn);
        cell("Defense", 381, 25, qik + skill + w.dfn);
        cell("Damage modifier", 432.5, 12.5, w.dam);
        cell("Damage", 451.5, 25, str + w.dam);
        cell("Specialty", 479, 18, w.weaponExpert ? "Yes" : "");
        cell("Range", 499, 33, w.range);
    });

    const equipment = [];
    for (const items of [armor, s.items ?? [], s.physicalBooks ?? []]) {
        for (const item of items) {
            const quantity = item.system.quantity;
            equipment.push(quantity != null && quantity !== 1 ? `${item.name} ×${quantity}` : item.name);
        }
    }
    set("Text56", equipment.join("; "));
}
