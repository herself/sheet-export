import { plainText } from './text.js';

// The original PDF gives consecutive ability cells letter suffixes, then digits
// (zero after nine), then a second run of letters beginning with "1a".
const abilityCells = [
    ['', 'b'], ['c', 'd'], ['e', 'f'], ['g', 'h'], ['i', 'j'], ['k', 'l'],
    ['m', 'n'], ['o', 'p'], ['q', 'r'], ['s', 't'], ['u', 'v'], ['w', 'x'],
    ['y', 'z'], ['1', '2'], ['3', '4'], ['5', '6'], ['7', '8'], ['9', '0'],
    ['1a', '1b'], ['1c', '1d'], ['1e', '1f'], ['1g', '1h'], ['1i', '1j'],
    ['1k', '1l'], ['1m', '1n'], ['1o', '1p'], ['1q', '1r'], ['1s', '1t'],
    ['1u', '1v'], ['1w', '1x'],
];

const descriptionFields = {
    birthname: 'Text12', gender: 'Text12c', nationality: 'Text12d',
    birthplace: 'Text12e', religion: 'Text12f', title: 'Text12g',
    height: 'Text14', weight: 'Text15', hair: 'Text16', eyes: 'Text17', handed: 'Text1',
};


function withDetail(value, detail) {
    if (value == null || detail == null) return value;
    return `${value} (${detail})`;
}

function traits(items) {
    return (items ?? [])
        .filter(item => !item.system.hidden || game.user.isGM)
        .map(item => item.system.impact?.value ? `${item.name} (${item.system.impact.value})` : item.name)
        .join('; ');
}

export default function page1(map) {
    const { actor } = map;
    const { system } = actor;
    const set = (field, value) => map.setCalculated(field, String(value ?? ''));
    const position = (field, x, y, w, h, value) => map.positioned(field, 1, x, y, w, h, String(value ?? ''));
    const covenant = system.covenant?.document?.system;
    const desc = system.description;
    const year = game.settings.get('arm5e', 'currentDate')?.year;
    let age = system.age?.value;
    let born = desc?.born?.value;
    // During creation Foundry treats the entered age as authoritative; after
    // creation the stored birth year drives age as the saga clock advances.
    if (year != null) {
        if (system.states?.creationMode && age != null) born = year - age;
        else if (!system.states?.creationMode && born != null) age = year - born;
    }

    set('Text2', actor.name);
    set('Text3', system.playername);
    set('Text4', covenant?.saga || game.world.title);
    set('Text5', covenant?.tribunal);
    position('Current Year', 239, 658, 60, 12, year);
    const role = system.charType?.value;
    const house = system.house?.value;
    if ((role === 'magus' || role === 'magusNPC') && house && house !== 'n-a') {
        set('Text7', game.i18n.localize(CONFIG.ARM5E.character.houses[house]?.label ?? house));
    }
    position('Age', 102, 610, 42, 16, age !== system.apparent?.value ? withDetail(age, system.apparent?.value) : age);
    set('Text8b', system.vitals?.siz?.value);
    if (role !== 'grog') set('Text8c', withDetail(system.con?.score, system.con?.points));
    if (role !== 'entity') {
        position('Decrepitude', 144, 575, 29, 13, withDetail(system.decrepitude?.finalScore, system.decrepitude?.points));
        position('Warping', 245, 575, 46, 13, withDetail(system.warping?.finalScore, system.warping?.points));
        set('Text10', plainText(system.decrepitude?.effects));
        set('Text24', plainText(system.warping?.effects));
    }
    set('Text12b', born);
    for (const [key, field] of Object.entries(descriptionFields)) set(field, desc?.[key]?.value);

    const characteristics = ['int', 'per', 'str', 'sta', 'pre', 'com', 'dex', 'qik'];
    for (const [i, key] of characteristics.entries()) {
        const characteristic = system.characteristics?.[key];
        if (!characteristic) continue;
        if (characteristic.aging) set(`Text${25 + 2 * i}`, `${characteristic.aging} aging pts`);
        set(`Text${26 + 2 * i}`, characteristic.value);
    }
    set('Text42', traits(system.virtues));
    set('Text44', traits(system.flaws));

    // The prepared list matches the actor sheet (including its ordering and
    // exclusion of alternate magic Arts). Only name and speciality have widgets.
    const abilities = system.abilities ?? [];
    const count = Math.min(abilities.length, abilityCells.length);
    for (let i = 0; i < count; i++) {
        const ability = abilities[i];
        const [name, speciality] = abilityCells[i];
        set(`Text46${name}`, ability.name);
        set(`Text46${speciality}`, ability.system.speciality);
        const y = 431 - 12 * i;
        position(`Ability ${i + 1} XP`, 323, y, 11, 12, ability.system.remainingXp);
        position(`Ability ${i + 1} Score`, 503, y, 26, 12, ability.system.finalScore);
    }
    if (abilities.length > count) map.warnOverflow('Abilities', abilities.length - count);
}
