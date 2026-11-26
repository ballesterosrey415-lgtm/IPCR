export const opcrCsvHeaders = [
    'Function Type',
    'Major Final Outputs',
    'Success Indicators (Targets / Measures)',
    'Weight (%)',
    'Annual Office Target',
    'Individual Annual Targets',
    'Allotted Budget',
    'Divisions Accountable',
    'Actual Accomplishments',
    'Quality',
    'Efficiency',
    'Timeliness',
    'Average',
    'Remarks',
];

const columnAliases = {
    functiontype: 'function_type',
    function: 'function_type',
    majorfinaloutputs: 'title',
    majorfinaloutput: 'title',
    output: 'title',
    successindicatorstargetsmeasures: 'description',
    successindicators: 'description',
    successindicator: 'description',
    indicator: 'description',
    description: 'description',
    weight: 'weight',
    weightpercent: 'weight',
    annualofficetarget: 'annual_office_target',
    individualannualtargets: 'individual_annual_targets',
    allottedbudget: 'allotted_budget',
    divisionsaccountable: 'divisions_accountable',
    actualaccomplishments: 'actual_accomplishments',
    quality: 'rating_quality',
    ratingquality: 'rating_quality',
    efficiency: 'rating_efficiency',
    ratingefficiency: 'rating_efficiency',
    timeliness: 'rating_timeliness',
    ratingtimeliness: 'rating_timeliness',
    average: 'average',
    averagerating: 'average',
    remarks: 'remarks',
};

function parseRows(text) {
    const rows = [];
    let row = [];
    let field = '';
    let quoted = false;

    for (let index = 0; index < text.length; index += 1) {
        const character = text[index];

        if (quoted) {
            if (character === '"' && text[index + 1] === '"') {
                field += '"';
                index += 1;
            } else if (character === '"') {
                quoted = false;
            } else {
                field += character;
            }
        } else if (character === '"' && field === '') {
            quoted = true;
        } else if (character === ',') {
            row.push(field);
            field = '';
        } else if (character === '\n' || character === '\r') {
            row.push(field);
            if (row.some((cell) => cell.trim() !== '')) {
                rows.push(row);
            }
            row = [];
            field = '';
            if (character === '\r' && text[index + 1] === '\n') {
                index += 1;
            }
        } else {
            field += character;
        }
    }

    if (quoted) {
        throw new Error('The CSV has an unclosed quoted field.');
    }

    row.push(field);
    if (row.some((cell) => cell.trim() !== '')) {
        rows.push(row);
    }

    return rows;
}

function numericValue(value, label, rowNumber, maximum = null) {
    const text = value.trim().replace(/,/g, '').replace(/%$/, '');
    if (!text) {
        return null;
    }

    const number = Number(text);
    if (!Number.isFinite(number) || number < 0 || (maximum !== null && number > maximum)) {
        const range = maximum === null ? 'a non-negative number' : `a number from 0 to ${maximum}`;
        throw new Error(`CSV row ${rowNumber}: "${label}" must be ${range}.`);
    }

    return number;
}

function functionType(value, rowNumber) {
    const type = value.trim().toLowerCase();
    if (['core', 'core function', 'core functions'].includes(type)) {
        return 'core';
    }
    if (['strategic', 'strategic function', 'strategic functions'].includes(type)) {
        return 'strategic';
    }

    throw new Error(`CSV row ${rowNumber}: Function Type must be Core or Strategic.`);
}

export function parseOpcrCsv(text) {
    const rows = parseRows(text.replace(/^\uFEFF/, ''));
    if (rows.length < 2) {
        throw new Error('The CSV needs a header row and at least one data row.');
    }

    const headers = rows[0].map((header) => header.trim().toLowerCase().replace(/[^a-z0-9]/g, ''));
    const columns = new Map();
    headers.forEach((header, index) => {
        const field = columnAliases[header];
        if (!field) {
            return;
        }
        if (columns.has(field)) {
            throw new Error(`The CSV has more than one column for "${field.replace(/_/g, ' ')}".`);
        }
        columns.set(field, index);
    });

    for (const required of ['function_type', 'title', 'description']) {
        if (!columns.has(required)) {
            throw new Error(`The CSV is missing the "${required.replace(/_/g, ' ')}" column.`);
        }
    }

    const entries = [];
    let previousType = null;
    let previousTitle = '';
    let currentEntry = null;

    rows.slice(1).forEach((cells, index) => {
        const rowNumber = index + 2;
        const value = (field) => {
            const column = columns.get(field);
            return column === undefined ? '' : (cells[column] ?? '').trim();
        };
        const rawType = value('function_type');
        const type = rawType ? functionType(rawType, rowNumber) : previousType;
        if (!type) {
            throw new Error(`CSV row ${rowNumber}: Function Type is required.`);
        }

        const title = value('title') || (type === previousType ? previousTitle : '');
        if (!title) {
            throw new Error(`CSV row ${rowNumber}: Major Final Outputs is required.`);
        }

        const description = value('description');
        if (!description) {
            throw new Error(`CSV row ${rowNumber}: Success Indicators is required.`);
        }

        if (!currentEntry || currentEntry.function_type !== type || currentEntry.title !== title) {
            currentEntry = {
                enabled: true,
                function_type: type,
                title,
                function_group: null,
                _uid: `csv-${rowNumber}`,
                items: [],
            };
            entries.push(currentEntry);
        }

        currentEntry.items.push({
            id: null,
            _uid: `csv-item-${rowNumber}`,
            description,
            weight: numericValue(value('weight'), 'Weight (%)', rowNumber, 100),
            annual_office_target: value('annual_office_target'),
            individual_annual_targets: value('individual_annual_targets'),
            allotted_budget: value('allotted_budget'),
            divisions_accountable: value('divisions_accountable'),
            actual_accomplishments: value('actual_accomplishments'),
            rating_quality: numericValue(value('rating_quality'), 'Quality', rowNumber, 5),
            rating_efficiency: numericValue(value('rating_efficiency'), 'Efficiency', rowNumber, 5),
            rating_timeliness: numericValue(value('rating_timeliness'), 'Timeliness', rowNumber, 5),
            average: numericValue(value('average'), 'Average', rowNumber, 5),
            remarks: value('remarks'),
        });

        previousType = type;
        previousTitle = title;
    });

    return entries;
}

export function downloadOpcrCsvTemplate() {
    const content = `\uFEFF${opcrCsvHeaders.join(',')}\r\n`;
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');

    link.href = url;
    link.download = 'opcr-form-template.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
}
