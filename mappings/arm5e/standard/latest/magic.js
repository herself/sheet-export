import { plainText } from './text.js';

// The supplied form has no widgets for the Arts, most casting operands, or raw vis.
// These rectangles are measured on page 3 (612 x 792 pt), from its top left.
const ART_COLUMNS = [
    ['techniques', ['cr', 'in', 'mu', 'pe', 're']],
    ['forms', ['an', 'aq', 'au', 'co', 'he']],
    ['forms', ['ig', 'im', 'me', 'te', 'vi']],
];

// Laboratory attribute, selected Ability, Ability x/width, top of equation.
const CASTING_ROWS = [
    ['fastCastingSpeed', 'finesse', 223, 23, 356],
    ['determiningEffect', 'awareness', 216, 32, 396],
    ['targeting', 'finesse', 226, 22, 432],
    ['concentration', 'concentration', 202, 46, 468],
    ['magicResistance', 'parma', 214, 21, 504],
    ['multipleCasting', 'finesse', 226, 22, 540],
];


function optionLabel(options, key) {
    const label = options?.[key]?.label;
    return label ? (globalThis.game?.i18n?.localize(label) ?? label) : key;
}

function spellArt(data, category, arts) {
    const key = data[category]?.value;
    if (!key) return '';
    const short = art => arts?.[art]?.short ?? art.charAt(0).toUpperCase() + art.slice(1);
    const req = Object.keys(data[`${category}-req`] ?? {}).filter(k => data[`${category}-req`][k]);
    // The form's narrowest Art widget is only 30 pt wide. Use standard Hermetic abbreviations.
    return req.length ? `${short(key)} (${req.map(short).join(', ')})` : short(key);
}

function mapSpells(map, set, spells, magic) {
    const slots = 10;
    for (let i = 0; i < Math.min(slots, spells.length); i++) {
        const { name, system: s } = spells[i];
        // Suffixes are not uniform: form starts at bare Text63; spell 10 uses 0.
        const n = (i + 1) % 10;
        set(`Text62${i ? 'abcdefghij'[i] : ''}`, name);
        set(`Text63${i || ''}`, spellArt(s, 'form', magic?.forms));
        set(`Text63b${n}`, spellArt(s, 'technique', magic?.techniques));
        set(`Text63c${n}`, s.level);
        set(`Text63d${n}`, s.bonus);
        set(`Text63e${n}`, optionLabel(magic?.ranges, s.range?.value));
        set(`Text63f${n}`, optionLabel(magic?.durations, s.duration?.value));
        set(`Text63g${n}`, optionLabel(magic?.targets, s.target?.value));
        set(`Text63h${n}`, s.xp);
        set(`Text63i${n}`, s.finalScore ?? s.derivedScore);
        set(`Text64${n}`, [s.ritual ? 'Ritual' : '', s.bonusDesc, s.masteryAbilities, s.description]
            .filter(Boolean).map(plainText).filter(Boolean).join('; '));
    }
    if (spells.length > slots) map.warnOverflow('Spells', spells.length - slots);
}

function mapFamiliar(set, place, fam, items) {
    if (!fam) return;
    const abilities = fam.abilities ?? items?.filter(i => i.type === 'abilityFamiliar') ?? [];
    const powers = fam.powers ?? items?.filter(i => i.type === 'powerFamiliar') ?? [];
    // Every player gets a zero-filled familiar template, even without a bond.
    if (!(fam.nameFam || fam.specieFam || abilities.length || powers.length ||
        Object.values(fam.cordFam ?? {}).some(Boolean) ||
        [fam.characteristicsFam, fam.vitalsFam].some(group => Object.values(group ?? {}).some(stat => stat.value)))) return;

    place('Familiar Name', 141, 596, 385, 17, [fam.nameFam, fam.specieFam].filter(Boolean).join(' — '));
    for (const [key, number] of Object.entries({ int: 8, per: 11, str: 13, sta: 18, pre: 19, com: 20, dex: 21, qik: 22 })) {
        set(`Text${number}`, fam.characteristicsFam?.[key]?.value);
    }
    for (const [key, number] of Object.entries({ size: 23, might: 41, soak: 43, fatigue: 45, initiative: 52, attack: 53, defense: 64, damage: 65 })) {
        set(`Text${number}`, fam.vitalsFam?.[key]?.value);
    }
    set('Text66', fam.cordFam?.bronze);
    set('Text67', fam.cordFam?.silver);
    set('Text68', fam.cordFam?.gold);
    const qualities = abilities.map(a => [a.name, a.system?.finalScore ?? a.system?.score].filter(v => v != null).join(' '));
    set('Text69', qualities.concat(powers.map(p => p.name)).join(', '));
}

export default function mapMagic(map) {
    const { system: s, items } = map.actor;
    const config = globalThis.CONFIG?.ARM5E;
    const set = (name, value) => {
        if (value != null && value !== '') map.setCalculated(name, String(value));
    };
    const place = (name, x, top, width, height, value) => {
        if (value != null && value !== '') map.positioned(name, 3, x, 792 - top - height, width, height, String(value));
    };

    set('Text57b', s.covenant?.document?.name ?? s.covenant?.value);
    if (s.charType?.value === 'magus' || s.charType?.value === 'magusNPC') {
        set('Text57', optionLabel(config?.character?.houses, s.house?.value));
        set('Text57c', plainText(s.sigil?.value));
        set('Text58', s.domusMagnus?.value);
        set('Text59', s.primus?.value);
        set('Text60', s.parens?.value);
        set('Text61', s.apprenticeship?.value);

        ART_COLUMNS.forEach(([group, keys], col) => keys.forEach((key, row) => {
            const art = s.arts?.[group]?.[key];
            if (!art) return;
            const x = 154 * col, top = 170 + 12 * row;
            place(`Art ${key} XP`, x + 84, top, 11, 11, art.xp == null ? null : art.xp + (art.xpBonus ?? 0));
            place(`Art ${key} Score`, x + 178, top, 30, 11, art.finalScore ?? art.derivedScore);
        }));

        const lab = s.laboratory;
        // All other characteristic operands are existing shared page-1 widgets (Int, Per, Qik).
        place('Concentration Stamina', 177, 468, 17, 11, s.characteristics?.sta?.value);
        for (const [key, ability, x, width, top] of CASTING_ROWS) {
            place(`${key} Ability`, x, top, width, 11, lab?.abilitiesSelected?.[ability]?.value);
            place(`${key} Total`, 258, top, 31, 11, lab?.[key]?.value);
        }
        place('Basic Lab Theory', 436, 288, 23, 11, lab?.abilitiesSelected?.magicTheory?.value);
        // No single Form applies to the prepared base total; the printed Form operand stays blank.
        place('Basic Lab Total', 494, 288, 32, 11, lab?.basicLabTotal?.value);
        mapFamiliar(set, place, s.familiar, items);
    }

    // Non-magi may also undergo a longevity ritual, own vis, or have spell items.
    const ritual = s.laboratory?.longevityRitual;
    if (ritual?.labTotal || s.bonuses?.traits?.aging || ritual?.modifier) {
        place('Longevity Lab Total', 363, 362, 27, 11, ritual?.labTotal);
        place('Longevity Age Roll Modifier', 469, 362, 60, 11, s.bonuses?.traits?.aging ?? ritual?.modifier);
    }
    set('Text6', plainText(ritual?.twilightScars));

    const vis = s.vis ?? items?.filter(i => i.type === 'vis') ?? [];
    const slots = 8;
    for (let i = 0; i < Math.min(slots, vis.length); i++) {
        const { name, system: v } = vis[i];
        const top = 471 + 12 * i;
        place(`Raw Vis Art ${i + 1}`, 319, top, 35, 11, optionLabel(config?.magic?.arts, v.art));
        place(`Raw Vis Pawns ${i + 1}`, 356, top, 34, 11, v.quantity ?? v.pawns);
        place(`Raw Vis Physical Form ${i + 1}`, 392, top, 138, 11, name);
    }
    if (vis.length > slots) map.warnOverflow('Raw vis', vis.length - slots);
    mapSpells(map, set, s.spells ?? items?.filter(i => i.type === 'spell') ?? [], config?.magic);
}
