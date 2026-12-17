import BaseMapping from '../../../../scripts/baseMapping.js';
import identity from './page1.js';
import combat from './page2.js';
import magic from './magic.js';

export default class ArsCharacterMapping extends BaseMapping {
    async createMappings() {
        await super.createMappings();
        this.widgets = [];
        this.overflow = [];
        this.pdfFiles = [{
            pdfUrl: '/modules/sheet-export/mappings/arm5e/arm5char_fillable.pdf',
            name: 'Ars Magica Fifth Edition Character Sheet',
            nameDownload: `${this.actor.name}.pdf`,
        }];
        identity(this);
        combat(this);
        magic(this);
        if (this.overflow.length) this.logWarning(`Entries beyond the printed rows were omitted: ${this.overflow.join('; ')}.`);
    }

    warnOverflow(label, omitted) {
        this.overflow.push(`${label}: ${omitted}`);
    }

    positioned(name, page, x, y, width, height, value) {
        if (value === '') return;
        this.widgets.push({ name, page, x, y, width, height });
        this.setCalculated(name, value);
    }

    prepareForm(pdf, form, font) {
        // The source form links the Concentration Stamina box to Intelligence.
        // Remove only that annotation, retaining the legitimate Intelligence copies.
        const intelligence = form.getTextField('Text26').acroField;
        const laboratory = pdf.getPage(2);
        const widgets = intelligence.getWidgets();
        const index = widgets.findIndex(w => w.P() === laboratory.ref && Math.round(w.getRectangle().y) === 309);
        if (index >= 0) {
            laboratory.node.removeAnnot(pdf.context.getObjectRef(widgets[index].dict));
            intelligence.removeWidget(index);
        }
        for (const { name, page, ...rect } of this.widgets) {
            if (form.getFieldMaybe(name)) continue;
            form.createTextField(name).addToPage(pdf.getPage(page - 1), {
                ...rect, borderWidth: 0, borderColor: undefined, backgroundColor: undefined,
            });
        }
        // The original multiline widgets for these three sections include the printed title.
        for (const [name, top] of [['Text42', 295], ['Text44', 175], ['Text56', 164]]) {
            const widget = form.getTextField(name).acroField.getWidgets()[0];
            const rect = widget.getRectangle();
            widget.setRectangle({ ...rect, height: top - rect.y });
        }
        const shortened = [];
        for (const entry of this.getFields(0)) {
            const { pdf: name, calculated } = entry;
            if (!calculated) continue;
            const field = form.getTextField(name);
            if (!field.isMultiline()) continue;
            const rect = field.acroField.getWidgets()[0].getRectangle();
            const bounds = { x: 0, y: 0, width: rect.width - 4, height: rect.height - 4 };
            // Measure words once at unit size; never lay out an unbounded spell
            // description just to discover that only a few lines fit on paper.
            const space = font.widthOfTextAtSize(' ', 1);
            const widths = new Map();
            const words = calculated.match(/\n|[^\s]+/g) ?? [];
            for (let size = 10; size >= 7; size--) {
                const maxWidth = bounds.width / size;
                const lines = Math.floor(bounds.height / (1.2 * font.heightAtSize(size)));
                let line = 1, width = 0, i = 0, end = 0;
                for (; i < words.length; i++) {
                    const word = words[i];
                    if (word === '\n') { line++; width = 0; continue; }
                    if (!widths.has(word)) widths.set(word, font.widthOfTextAtSize(word, 1));
                    const w = widths.get(word);
                    if (width && width + space + w > maxWidth) { line++; width = 0; }
                    if (line > lines || w > maxWidth) break;
                    width += (width ? space : 0) + w;
                    if (line < lines || width + font.widthOfTextAtSize('…', 1) <= maxWidth) end = i + 1;
                }
                if (i !== words.length && size > 7) continue;
                if (i !== words.length) {
                    entry.calculated = words.slice(0, end).join(' ').replace(/ *\n */g, '\n') + '…';
                    shortened.push(name);
                }
                field.setFontSize(size);
                break;
            }
        }
        if (shortened.length) this.logWarning(`Long text shortened for print (marked …): ${shortened.join(', ')}.`);
    }
}
