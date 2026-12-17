export function plainText(value) {
    if (!value) return '';
    if (/[<&]/.test(value)) {
        const doc = new DOMParser().parseFromString(value.replace(/<\/(?:p|div|li)>|<br\s*\/?>/gi, '$& '), 'text/html');
        doc.querySelectorAll('section.secret, script, style').forEach(el => el.remove());
        value = doc.body.textContent;
    }
    return value.replace(/@(?:UUID|Compendium)\[[^\]]+\]\{([^}]+)\}/g, '$1').replace(/\s+/g, ' ').trim();
}
