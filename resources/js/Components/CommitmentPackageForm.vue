<script setup>
import EvidencePanel from '@/Components/EvidencePanel.vue';
import InputError from '@/Components/InputError.vue';
import PrimaryButton from '@/Components/PrimaryButton.vue';
import SecondaryButton from '@/Components/SecondaryButton.vue';
import TextInput from '@/Components/TextInput.vue';
import { formatOpcrPeriod } from '@/utils/ipcrFormEntries';
import { downloadOpcrCsvTemplate, parseOpcrCsv, parseOpcrExcelRows } from '@/utils/opcrCsv';
import { computed, ref } from 'vue';

const entries = defineModel('entries', { type: Array, required: true });

const evidence = defineModel('evidence', {
    type: Object,
    default: () => ({ title: '', description: '', files: [] }),
});

const props = defineProps({
    weightSummary: {
        type: Object,
        required: true,
    },
    errors: {
        type: Object,
        default: () => ({}),
    },
    processing: {
        type: Boolean,
        default: false,
    },
    showEvidence: {
        type: Boolean,
        default: false,
    },
    layout: {
        type: String,
        default: 'ipcr',
    },
    opcrYear: {
        type: [Number, String],
        default: null,
    },
    opcrQuarters: {
        type: Array,
        default: () => [1, 2],
    },
    directorSignatureUrl: {
        type: String,
        default: null,
    },
    chairpersonSignatureUrl: {
        type: String,
        default: null,
    },
    opcrDate: {
        type: String,
        default: '',
    },
    submitLabel: {
        type: String,
        default: 'Save commitments',
    },
    intro: {
        type: String,
        default: 'Fill in commitments like the IPCR form. Use + Add row under a Function for each Services/Indicator that has its own Weight, Annual Office Target, and Individual Annual Targets. Drag the handle to rearrange rows.',
    },
    showCancel: {
        type: Boolean,
        default: true,
    },
});

const directorName = defineModel('directorName', {
    type: String,
    default: '',
});

const chairpersonName = defineModel('chairpersonName', {
    type: String,
    default: '',
});

defineEmits(['submit', 'cancel']);

const errorList = computed(() =>
    Object.values(props.errors || {}).filter((m) => typeof m === 'string' && m.length),
);

const coreEntries = computed(() =>
    entries.value
        .map((entry, idx) => ({ entry, idx }))
        .filter((x) => x.entry.function_type === 'core'),
);

const strategicEntries = computed(() =>
    entries.value
        .map((entry, idx) => ({ entry, idx }))
        .filter((x) => x.entry.function_type === 'strategic'),
);

const sections = computed(() => [
    { type: 'core', label: 'Core Functions', list: coreEntries.value, tone: 'blue' },
    { type: 'strategic', label: 'Strategic Functions', list: strategicEntries.value, tone: 'amber' },
]);

const orderedEntries = computed(() =>
    entries.value.map((entry, idx) => ({ entry, idx })),
);

const opcrPeriod = computed(() => formatOpcrPeriod(props.opcrYear, props.opcrQuarters));

const dragFrom = ref(null);
const dragOver = ref(null);
const importError = ref('');
const importStatus = ref('');

async function importOpcrFile(event) {
    const input = event.target;
    const file = input.files?.[0];
    input.value = '';
    importError.value = '';
    importStatus.value = '';

    if (!file) {
        return;
    }

    if (file.size > 10 * 1024 * 1024) {
        importError.value = 'The file must be 10 MB or smaller.';
        return;
    }

    const isExcel = /\.(xlsx|xls)$/i.test(file.name);
    if (!isExcel && !/\.csv$/i.test(file.name)) {
        importError.value = 'Choose an Excel (.xlsx or .xls) or CSV file.';
        return;
    }

    try {
        let importedEntries;

        if (isExcel) {
            const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
            if (!csrfToken) {
                throw new Error('Could not verify this page. Refresh it and try again.');
            }

            const body = new FormData();
            body.append('file', file);
            const response = await fetch(route('admin.forms.import-excel'), {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrfToken,
                    'X-Requested-With': 'XMLHttpRequest',
                },
                body,
            });

            if (!response.headers.get('content-type')?.includes('application/json')) {
                throw new Error('The Excel import returned an unexpected response. Refresh the page and try again.');
            }

            const payload = await response.json();
            if (!response.ok) {
                const validationMessage = Object.values(payload.errors || {}).flat()[0];
                throw new Error(validationMessage || payload.message || 'Could not read the Excel file.');
            }

            const parsedExcel = parseOpcrExcelRows(payload.rows);
            importedEntries = parsedExcel.entries;
            const importNotes = [];
            if (parsedExcel.missingColumns.includes('Function Type')) {
                importNotes.push('Function Type is missing; entries use section labels when available and default to Core Functions otherwise.');
            }
            const missingDataColumns = parsedExcel.missingColumns.filter((column) => column !== 'Function Type');
            if (missingDataColumns.length) {
                importNotes.push(`Missing columns left blank: ${missingDataColumns.join(', ')}.`);
            }
            if (parsedExcel.incompleteRows > 0) {
                importNotes.push(`${parsedExcel.incompleteRows} row(s) have blank output or indicator fields; complete them before saving.`);
            }
            if (importNotes.length) {
                importStatus.value = `${importNotes.join(' ')} `;
            }
        } else {
            importedEntries = parseOpcrCsv(await file.text());
        }

        entries.value = importedEntries;
        const rowCount = importedEntries.reduce((count, entry) => count + entry.items.length, 0);
        importStatus.value += `${rowCount} ${isExcel ? 'Excel' : 'CSV'} row(s) loaded. Review the form and click ${props.submitLabel} to save. Current rows will be replaced when saved.`;
    } catch (error) {
        importError.value = error instanceof Error
            ? error.message
            : 'Could not read the file. Check it and try again.';
    }
}

function newItemRow() {
    const item = {
        _uid: Date.now() + Math.random(),
        id: null,
        description: '',
        weight: null,
        annual_office_target: '',
        individual_annual_targets: '',
    };

    if (props.layout === 'opcr') {
        Object.assign(item, {
            allotted_budget: '',
            divisions_accountable: '',
            actual_accomplishments: '',
            rating_quality: '',
            rating_efficiency: '',
            rating_timeliness: '',
            average: '',
            remarks: '',
        });
    }

    return item;
}

function sectionCap(type) {
    return type === 'core'
        ? Number(props.weightSummary?.core_cap ?? 60)
        : Number(props.weightSummary?.strategic_cap ?? 40);
}

function entryWeightTotal(entry) {
    return (entry.items || []).reduce((sum, it) => sum + Number(it.weight || 0), 0);
}

function sectionWeightTotal(type) {
    return entries.value
        .filter((e) => e.enabled && e.function_type === type)
        .reduce((sum, e) => sum + entryWeightTotal(e), 0);
}

function sectionRemaining(type) {
    return Math.max(0, Math.round((sectionCap(type) - sectionWeightTotal(type)) * 100) / 100);
}

function functionIndexes(type) {
    return entries.value
        .map((entry, idx) => ({ entry, idx }))
        .filter((row) => row.entry.function_type === type)
        .map((row) => row.idx);
}

function addItemRow(entryIdx) {
    const entry = entries.value[entryIdx];
    if (!entry) return;
    entry.items.push(newItemRow());
}

function removeItemRow(entryIdx, itemIdx) {
    const entry = entries.value[entryIdx];
    if (!entry || entry.items.length <= 1) return;
    entry.items.splice(itemIdx, 1);
}

function addFunctionEntry(type) {
    const last = [...entries.value].reverse().findIndex((e) => e.function_type === type);
    const insertAt = last === -1 ? entries.value.length : entries.value.length - last;
    entries.value.splice(insertAt, 0, {
        enabled: true,
        function_type: type,
        title: '',
        _uid: `e-${type}-${Date.now()}-${Math.random()}`,
        items: [newItemRow()],
    });
}

function removeFunctionEntry(eIdx) {
    const type = entries.value[eIdx]?.function_type;
    const sameType = entries.value.filter((e) => e.function_type === type);
    if (sameType.length <= 1) return;
    entries.value.splice(eIdx, 1);
}

function moveFunction(entryIdx, delta) {
    const type = entries.value[entryIdx]?.function_type;
    if (!type) return;
    const same = entries.value
        .map((entry, idx) => ({ entry, idx }))
        .filter((x) => x.entry.function_type === type);
    const pos = same.findIndex((x) => x.idx === entryIdx);
    const target = same[pos + delta];
    if (!target) return;
    const copy = [...entries.value];
    const current = copy[entryIdx];
    copy[entryIdx] = copy[target.idx];
    copy[target.idx] = current;
    entries.value = copy;
}

function onItemDragStart(event, entryIdx, itemIdx) {
    dragFrom.value = { entryIdx, itemIdx };
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', `${entryIdx}:${itemIdx}`);
}

function onItemDragOver(event, entryIdx, itemIdx) {
    event.preventDefault();
    if (!dragFrom.value) return;
    if (entries.value[dragFrom.value.entryIdx]?.function_type !== entries.value[entryIdx]?.function_type) {
        return;
    }
    event.dataTransfer.dropEffect = 'move';
    dragOver.value = { entryIdx, itemIdx };
}

function onItemDrop(event, entryIdx, itemIdx) {
    event.preventDefault();
    const from = dragFrom.value;
    dragFrom.value = null;
    dragOver.value = null;
    if (!from) return;

    const source = entries.value[from.entryIdx];
    const target = entries.value[entryIdx];
    if (!source || !target || source.function_type !== target.function_type) {
        return;
    }

    if (from.entryIdx === entryIdx) {
        if (from.itemIdx === itemIdx) return;
        const next = [...source.items];
        const [row] = next.splice(from.itemIdx, 1);
        next.splice(itemIdx, 0, row);
        entries.value[entryIdx].items = next;
        return;
    }

    if (source.items.length <= 1) {
        return;
    }

    const nextSource = [...source.items];
    const [row] = nextSource.splice(from.itemIdx, 1);
    source.items = nextSource;
    const nextTarget = [...target.items];
    nextTarget.splice(itemIdx, 0, row);
    target.items = nextTarget;
}

function onItemDragEnd() {
    dragFrom.value = null;
    dragOver.value = null;
}

function isDropTarget(entryIdx, itemIdx) {
    return dragOver.value?.entryIdx === entryIdx && dragOver.value?.itemIdx === itemIdx;
}
</script>

<template>
    <div class="space-y-6">
        <p v-if="intro" class="text-xs text-slate-500">
            {{ intro }}
        </p>

        <div v-if="layout === 'opcr'" class="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                    <label class="block text-xs font-semibold text-slate-800" for="opcr-file-upload">
                        Fill this form from Excel or CSV
                    </label>
                    <p class="mt-1 text-xs text-slate-500">
                        Use the same column labels as the OPCR. Include one row per indicator; repeat the function and output for additional indicators.
                    </p>
                    <input
                        id="opcr-file-upload"
                        type="file"
                        accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
                        class="mt-2 block w-full text-sm text-slate-600"
                        @change="importOpcrFile"
                    />
                </div>
                <button
                    type="button"
                    class="inline-flex shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
                    @click="downloadOpcrCsvTemplate"
                >
                    Download CSV template
                </button>
            </div>
            <p v-if="importError" class="mt-2 text-sm text-red-600" role="alert">{{ importError }}</p>
            <p v-if="importStatus" class="mt-2 text-sm text-emerald-700" role="status">{{ importStatus }}</p>
        </div>

        <div v-if="layout === 'opcr'" class="opcr-editor space-y-4 border border-slate-300 bg-white p-3 sm:p-5">
            <div class="border-b border-black pb-4 text-slate-900">
                <p class="text-right text-xs font-bold">
                    FORM 3. OFFICE PERFORMANCE COMMITMENT AND REVIEW (OPCR)
                </p>
                <p class="mt-4 text-xs leading-relaxed">
                    I, {{ directorName }}, Director IV of CHEDRO MIMAROPA, commit to deliver and agree to be rated on the attainment
                    of the following targets in accordance with the indicated measures for the period of
                    <strong>{{ opcrPeriod }}</strong>.
                </p>
                <div class="mt-4 grid grid-cols-1 gap-4 text-center text-[10px] sm:grid-cols-3">
                    <div>
                        <div class="flex h-12 items-end justify-center">
                            <img
                                v-if="directorSignatureUrl"
                                :src="directorSignatureUrl"
                                :alt="`${directorName} e-signature`"
                                class="max-h-10 max-w-full object-contain"
                            />
                        </div>
                        <div class="border-t border-black pt-1.5">
                            {{ directorName }}<br />Director IV<br />Date: {{ opcrDate }}
                        </div>
                    </div>
                    <div>
                        <div class="flex h-12 items-end justify-center">
                            <img
                                v-if="chairpersonSignatureUrl"
                                :src="chairpersonSignatureUrl"
                                :alt="`${chairpersonName} e-signature`"
                                class="max-h-10 max-w-full object-contain"
                            />
                        </div>
                        <div class="border-t border-black pt-1.5">
                            Approved by:<br /><strong>{{ chairpersonName }}</strong><br />Chairperson
                        </div>
                    </div>
                    <div class="border-t border-black pt-1.5">
                        Date Approved: {{ opcrDate }}<br />
                        Rating Scale: 5 Outstanding · 4 Very Satisfactory · 3 Satisfactory · 2 Unsatisfactory · 1 Poor
                    </div>
                </div>
            </div>

            <p class="text-xs text-slate-600">
                Edit cells directly. Add or remove output rows as needed; the application’s existing IPCR weight and target fields remain under each indicator’s settings.
            </p>

            <div class="overflow-x-auto border border-black">
                <table class="min-w-[1850px] w-full table-fixed border-collapse text-[10px] leading-tight">
                    <colgroup>
                        <col style="width: 14%" />
                        <col style="width: 20%" />
                        <col style="width: 8%" />
                        <col style="width: 11%" />
                        <col style="width: 23%" />
                        <col style="width: 4%" />
                        <col style="width: 4%" />
                        <col style="width: 4%" />
                        <col style="width: 6%" />
                        <col style="width: 6%" />
                    </colgroup>
                    <thead class="bg-slate-100 text-center font-bold uppercase text-slate-900">
                        <tr>
                            <th class="border border-black px-2 py-2" rowspan="2">Major Final Outputs</th>
                            <th class="border border-black px-2 py-2" rowspan="2">
                                Success Indicators
                                <span class="block font-normal">(Targets / Measures)</span>
                            </th>
                            <th class="border border-black px-2 py-2" rowspan="2">Allotted Budget</th>
                            <th class="border border-black px-2 py-2" rowspan="2">Divisions Accountable</th>
                            <th class="border border-black px-2 py-2" rowspan="2">Actual Accomplishments</th>
                            <th class="border border-black px-2 py-2" colspan="3">Rating</th>
                            <th class="border border-black px-2 py-2" rowspan="2">Average</th>
                            <th class="border border-black px-2 py-2" rowspan="2">Remarks</th>
                        </tr>
                        <tr>
                            <th class="border border-black px-1 py-1">Quality</th>
                            <th class="border border-black px-1 py-1">Efficiency</th>
                            <th class="border border-black px-1 py-1">Timeliness</th>
                        </tr>
                    </thead>
                    <tbody>
                        <template v-for="({ entry, idx: eIdx }) in orderedEntries" :key="entry._uid || `opcr-${eIdx}`">
                            <template v-for="(item, iIdx) in entry.items" :key="item._uid ?? item.id ?? iIdx">
                                <tr
                                    class="align-top"
                                    :class="[
                                        entry.enabled ? '' : 'opacity-50',
                                        isDropTarget(eIdx, iIdx) ? 'bg-sky-50 ring-2 ring-inset ring-sky-300' : '',
                                    ]"
                                    @dragover="onItemDragOver($event, eIdx, iIdx)"
                                    @drop="onItemDrop($event, eIdx, iIdx)"
                                    @dragend="onItemDragEnd"
                                >
                                    <td
                                        v-if="iIdx === 0"
                                        :rowspan="entry.items.length"
                                        class="border border-black p-1.5"
                                    >
                                        <textarea
                                            v-model="entry.title"
                                            rows="4"
                                            class="w-full resize-y border-0 bg-transparent p-1 text-[10px] font-semibold focus:ring-1 focus:ring-blue-500"
                                            placeholder="Major final output"
                                        />
                                        <div class="mt-1 flex items-center justify-between gap-1">
                                            <label class="inline-flex items-center gap-1 text-[9px]">
                                                <input
                                                    v-model="entry.enabled"
                                                    type="checkbox"
                                                    class="rounded border-slate-300 text-blue-600"
                                                />
                                                Include
                                            </label>
                                        </div>
                                        <div class="mt-2 flex flex-wrap gap-1">
                                            <button
                                                v-if="functionIndexes(entry.function_type).length > 1"
                                                type="button"
                                                class="rounded border border-rose-200 px-1.5 py-0.5 text-[9px] text-rose-700"
                                                @click="removeFunctionEntry(eIdx)"
                                            >
                                                Remove output
                                            </button>
                                            <button
                                                v-if="functionIndexes(entry.function_type).length > 1"
                                                type="button"
                                                class="rounded border border-slate-300 px-1.5 py-0.5 text-[9px] text-slate-600"
                                                :disabled="functionIndexes(entry.function_type)[0] === eIdx"
                                                @click="moveFunction(eIdx, -1)"
                                            >
                                                ↑
                                            </button>
                                            <button
                                                v-if="functionIndexes(entry.function_type).length > 1"
                                                type="button"
                                                class="rounded border border-slate-300 px-1.5 py-0.5 text-[9px] text-slate-600"
                                                :disabled="functionIndexes(entry.function_type).slice(-1)[0] === eIdx"
                                                @click="moveFunction(eIdx, 1)"
                                            >
                                                ↓
                                            </button>
                                        </div>
                                    </td>
                                    <td class="border border-black p-1.5">
                                        <textarea
                                            v-model="item.description"
                                            rows="4"
                                            class="w-full resize-y border-0 bg-transparent p-1 text-[10px] focus:ring-1 focus:ring-blue-500"
                                            placeholder="Success indicator / target / measure"
                                        />
                                        <div class="mt-1 flex flex-wrap items-center gap-1">
                                            <button
                                                type="button"
                                                class="rounded border border-blue-300 px-1.5 py-0.5 text-[9px] font-semibold text-blue-700"
                                                @click="addItemRow(eIdx)"
                                            >
                                                + Row
                                            </button>
                                            <button
                                                v-if="entry.items.length > 1"
                                                type="button"
                                                class="rounded border border-rose-200 px-1.5 py-0.5 text-[9px] text-rose-700"
                                                @click="removeItemRow(eIdx, iIdx)"
                                            >
                                                −
                                            </button>
                                            <button
                                                type="button"
                                                class="cursor-grab rounded border border-slate-300 px-1.5 py-0.5 text-[9px] text-slate-600"
                                                title="Drag to reorder"
                                                draggable="true"
                                                @dragstart="onItemDragStart($event, eIdx, iIdx)"
                                            >
                                                Move
                                            </button>
                                        </div>
                                        <details class="mt-2 border-t border-slate-200 pt-1.5">
                                            <summary class="cursor-pointer text-[9px] font-semibold text-slate-600">
                                                IPCR application fields
                                            </summary>
                                            <div class="mt-2 grid gap-2">
                                                <label class="text-[9px] text-slate-600">
                                                    Weight (%)
                                                    <TextInput
                                                        v-model="item.weight"
                                                        type="number"
                                                        step="0.01"
                                                        min="0"
                                                        max="100"
                                                        class="mt-0.5 block w-full text-[10px]"
                                                    />
                                                </label>
                                                <label class="text-[9px] text-slate-600">
                                                    Annual office target
                                                    <TextInput v-model="item.annual_office_target" type="text" class="mt-0.5 block w-full text-[10px]" />
                                                </label>
                                                <label class="text-[9px] text-slate-600">
                                                    Individual annual targets
                                                    <TextInput v-model="item.individual_annual_targets" type="text" class="mt-0.5 block w-full text-[10px]" />
                                                </label>
                                            </div>
                                        </details>
                                    </td>
                                    <td class="border border-black p-1.5">
                                        <textarea
                                            v-model="item.allotted_budget"
                                            rows="4"
                                            class="w-full resize-y border-0 bg-transparent p-1 text-[10px] text-center focus:ring-1 focus:ring-blue-500"
                                            placeholder="Budget"
                                        />
                                    </td>
                                    <td class="border border-black p-1.5">
                                        <textarea
                                            v-model="item.divisions_accountable"
                                            rows="4"
                                            class="w-full resize-y border-0 bg-transparent p-1 text-[10px] focus:ring-1 focus:ring-blue-500"
                                            placeholder="Division / unit"
                                        />
                                    </td>
                                    <td class="border border-black p-1.5">
                                        <textarea
                                            v-model="item.actual_accomplishments"
                                            rows="4"
                                            class="w-full resize-y border-0 bg-transparent p-1 text-[10px] focus:ring-1 focus:ring-blue-500"
                                            placeholder="Actual accomplishments"
                                        />
                                    </td>
                                    <td v-for="rating in ['quality', 'efficiency', 'timeliness']" :key="rating" class="border border-black p-1">
                                        <TextInput
                                            v-model="item[`rating_${rating}`]"
                                            type="number"
                                            min="0"
                                            max="5"
                                            step="0.01"
                                            :aria-label="rating"
                                            class="block w-full border-0 bg-transparent px-0 text-center text-[10px] focus:ring-1 focus:ring-blue-500"
                                        />
                                    </td>
                                    <td class="border border-black p-1">
                                        <TextInput
                                            v-model="item.average"
                                            type="number"
                                            min="0"
                                            max="5"
                                            step="0.01"
                                            aria-label="Average rating"
                                            class="block w-full border-0 bg-transparent px-0 text-center text-[10px] focus:ring-1 focus:ring-blue-500"
                                        />
                                    </td>
                                    <td class="border border-black p-1.5">
                                        <textarea
                                            v-model="item.remarks"
                                            rows="4"
                                            class="w-full resize-y border-0 bg-transparent p-1 text-[10px] focus:ring-1 focus:ring-blue-500"
                                            placeholder="Remarks"
                                        />
                                    </td>
                                </tr>
                            </template>
                        </template>
                    </tbody>
                </table>
            </div>

            <div class="flex flex-wrap gap-2">
                <button
                    type="button"
                    class="rounded border border-slate-400 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                    @click="addFunctionEntry('core')"
                >
                    + Add Major Final Output
                </button>
                <button
                    type="button"
                    class="rounded border border-slate-400 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                    @click="addFunctionEntry('strategic')"
                >
                    + Add Strategic Output
                </button>
                <span class="self-center text-[10px] text-slate-500">
                    IPCR allocation: Core {{ sectionWeightTotal('core') }}% / {{ sectionCap('core') }}%;
                    Strategic {{ sectionWeightTotal('strategic') }}% / {{ sectionCap('strategic') }}%
                </span>
            </div>

            <div class="grid gap-4 border-t border-black pt-4 text-[10px] text-slate-900 lg:grid-cols-2">
                <div>
                    <h4 class="mb-1 text-center font-bold">Interpretation of Overall Rating</h4>
                    <table class="w-full border-collapse text-center">
                        <thead>
                            <tr>
                                <th class="border border-black p-1">Range</th>
                                <th class="border border-black p-1">Final Numerical Rating</th>
                                <th class="border border-black p-1">Adjectival Rating</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="rating in [['5.0', '5', 'Outstanding'], ['4.0 - 4.9', '4', 'Very Satisfactory'], ['3.0 - 3.9', '3', 'Satisfactory'], ['2.0 - 2.9', '2', 'Unsatisfactory'], ['1.0 - 1.9', '1', 'Poor']]" :key="rating[0]">
                                <td class="border border-black p-1">{{ rating[0] }}</td>
                                <td class="border border-black p-1">{{ rating[1] }}</td>
                                <td class="border border-black p-1">{{ rating[2] }}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <div>
                    <h4 class="mb-1 text-center font-bold">Rating by Category</h4>
                    <table class="w-full border-collapse text-center">
                        <thead>
                            <tr>
                                <th class="border border-black p-1">Category</th>
                                <th class="border border-black p-1">Quality</th>
                                <th class="border border-black p-1">Efficiency</th>
                                <th class="border border-black p-1">Timeliness</th>
                                <th class="border border-black p-1">Average</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="category in ['Strategic Priority', 'Core Function', 'Support Function']" :key="category">
                                <td class="border border-black p-1 text-left">{{ category }}</td>
                                <td v-for="n in 4" :key="n" class="h-6 border border-black p-1"></td>
                            </tr>
                            <tr>
                                <td colspan="4" class="border border-black p-1 text-right font-bold">Final Average Rating</td>
                                <td class="h-6 border border-black p-1"></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
            <div class="grid gap-6 border-t border-black pt-4 text-[10px] sm:grid-cols-2">
                <div class="text-center">Assessed by: ____________________________<br /><br />Date: ____________</div>
                <div class="text-center">Final Rating by: ____________________________<br /><br />Date: ____________</div>
            </div>
        </div>

        <div v-else class="overflow-x-auto rounded-lg border border-slate-300">
            <p class="border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-[10px] text-slate-500 sm:hidden">
                Swipe sideways to edit all columns
            </p>
            <table class="min-w-[720px] w-full border-collapse text-xs">
                <thead class="bg-slate-100 text-[11px] font-semibold text-slate-700">
                    <tr>
                        <th class="border border-slate-300 px-2 py-2 text-center" style="min-width: 190px">MFO / PAP<br />(Function)</th>
                        <th class="border border-slate-300 px-2 py-2 text-center" style="min-width: 260px">
                            Services / Programs / Projects / Indicators
                            <br />
                            <span class="text-[10px] font-normal normal-case text-slate-500">
                                Drag the handle to rearrange rows
                            </span>
                        </th>
                        <th class="border border-slate-300 px-2 py-2 text-center" style="min-width: 72px">Weight</th>
                        <th class="border border-slate-300 px-2 py-2 text-center" style="min-width: 110px">Annual Office Target</th>
                        <th class="border border-slate-300 px-2 py-2 text-center" style="min-width: 110px">Individual Annual Targets</th>
                        <th class="border border-slate-300 px-2 py-2 text-center" style="min-width: 88px">Move</th>
                    </tr>
                </thead>
                <tbody>
                    <template v-for="section in sections" :key="section.type">
                        <tr :class="section.tone === 'core' || section.type === 'core' ? 'bg-blue-50' : 'bg-amber-50'">
                            <td
                                colspan="6"
                                class="border border-slate-300 px-2 py-1 text-center text-[11px] font-bold uppercase tracking-wide"
                                :class="sectionWeightTotal(section.type) > sectionCap(section.type) + 0.01
                                    ? 'bg-rose-100 text-rose-900'
                                    : section.type === 'core' ? 'text-blue-900' : 'text-amber-900'"
                            >
                                {{ section.label }} · Shared cap {{ sectionCap(section.type) }}% —
                                Σ <strong>{{ sectionWeightTotal(section.type) }}%</strong> used ·
                                <span :class="sectionRemaining(section.type) === 0 ? 'text-emerald-700' : ''">
                                    {{ sectionRemaining(section.type) }}% remaining
                                </span>
                            </td>
                        </tr>
                        <template v-for="({ entry, idx: eIdx }) in section.list" :key="entry._uid || (section.type + '-' + eIdx)">
                            <template v-for="(item, iIdx) in entry.items" :key="item._uid ?? item.id ?? iIdx">
                                <tr
                                    :class="[
                                        entry.enabled ? '' : 'opacity-50',
                                        isDropTarget(eIdx, iIdx) ? 'bg-sky-50 ring-2 ring-inset ring-sky-300' : '',
                                    ]"
                                    @dragover="onItemDragOver($event, eIdx, iIdx)"
                                    @drop="onItemDrop($event, eIdx, iIdx)"
                                    @dragend="onItemDragEnd"
                                >
                                    <td
                                        v-if="iIdx === 0"
                                        :rowspan="entry.items.length"
                                        class="border border-slate-300 px-2 py-1 align-top"
                                    >
                                        <TextInput
                                            v-model="entry.title"
                                            type="text"
                                            class="block w-full text-xs"
                                            :placeholder="section.type === 'core' ? 'e.g. Development of Standards... (optional)' : 'e.g. Strategic Project... (optional)'"
                                        />
                                        <div class="mt-2 flex items-center justify-between gap-2 text-[10px] text-slate-500">
                                            <label class="inline-flex items-center gap-1">
                                                <input
                                                    v-model="entry.enabled"
                                                    type="checkbox"
                                                    class="rounded border-slate-300 text-blue-600 shadow-sm"
                                                />
                                                Include
                                            </label>
                                            <span>Σ wt: <strong>{{ entryWeightTotal(entry) }}%</strong></span>
                                        </div>
                                        <div class="mt-2 flex flex-wrap gap-1">
                                            <button
                                                type="button"
                                                class="inline-flex items-center rounded border px-2 py-1 text-[10px] font-semibold"
                                                :class="section.type === 'core'
                                                    ? 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                                                    : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'"
                                                @click="addItemRow(eIdx)"
                                            >
                                                + Add row
                                            </button>
                                            <button
                                                v-if="section.list.length > 1"
                                                type="button"
                                                class="inline-flex items-center rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[10px] font-semibold text-rose-700 hover:bg-rose-100"
                                                @click="removeFunctionEntry(eIdx)"
                                            >
                                                − Remove function
                                            </button>
                                        </div>
                                        <div v-if="section.list.length > 1" class="mt-2 flex gap-1">
                                            <button
                                                type="button"
                                                class="rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                                                :disabled="section.list[0].idx === eIdx"
                                                title="Move function up"
                                                @click="moveFunction(eIdx, -1)"
                                            >
                                                ↑ Function
                                            </button>
                                            <button
                                                type="button"
                                                class="rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                                                :disabled="section.list[section.list.length - 1].idx === eIdx"
                                                title="Move function down"
                                                @click="moveFunction(eIdx, 1)"
                                            >
                                                ↓ Function
                                            </button>
                                        </div>
                                    </td>
                                    <td class="border border-slate-300 px-2 py-1 align-top">
                                        <textarea
                                            v-model="item.description"
                                            rows="3"
                                            class="block w-full rounded-md border-gray-300 text-xs shadow-sm focus:border-blue-500 focus:ring-blue-500"
                                            placeholder="One indicator per line"
                                        />
                                    </td>
                                    <td class="border border-slate-300 px-2 py-1 align-top">
                                        <TextInput
                                            v-model="item.weight"
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            max="100"
                                            class="block w-full text-xs"
                                            placeholder="Optional"
                                        />
                                    </td>
                                    <td class="border border-slate-300 px-2 py-1 align-top">
                                        <TextInput v-model="item.annual_office_target" type="text" class="block w-full text-xs" />
                                    </td>
                                    <td class="border border-slate-300 px-2 py-1 align-top">
                                        <TextInput v-model="item.individual_annual_targets" type="text" class="block w-full text-xs" />
                                    </td>
                                    <td class="border border-slate-300 px-1 py-1 text-center align-top">
                                        <div class="flex items-center justify-center gap-1">
                                            <button
                                                v-if="entry.items.length > 1"
                                                type="button"
                                                class="inline-flex h-7 w-7 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-sm font-bold text-rose-700 hover:bg-rose-100"
                                                title="Remove this row"
                                                @click="removeItemRow(eIdx, iIdx)"
                                            >
                                                ×
                                            </button>
                                            <button
                                                type="button"
                                                class="flex h-7 w-7 cursor-grab items-center justify-center rounded border border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 active:cursor-grabbing"
                                                title="Drag to reorder"
                                                draggable="true"
                                                @dragstart="onItemDragStart($event, eIdx, iIdx)"
                                            >
                                                <svg class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                                                    <path d="M7 4h2v2H7V4zm4 0h2v2h-2V4zM7 9h2v2H7V9zm4 0h2v2h-2V9zM7 14h2v2H7v-2zm4 0h2v2h-2v-2z" />
                                                </svg>
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            </template>
                        </template>
                        <tr :class="section.type === 'core' ? 'bg-blue-50/40' : 'bg-amber-50/40'">
                            <td colspan="6" class="border border-slate-300 px-2 py-2 text-center">
                                <button
                                    type="button"
                                    class="inline-flex items-center rounded-md border bg-white px-3 py-1.5 text-[11px] font-semibold shadow-sm"
                                    :class="section.type === 'core'
                                        ? 'border-blue-300 text-blue-700 hover:bg-blue-50'
                                        : 'border-amber-300 text-amber-800 hover:bg-amber-50'"
                                    @click="addFunctionEntry(section.type)"
                                >
                                    + Add {{ section.type === 'core' ? 'Core' : 'Strategic' }} Function
                                </button>
                            </td>
                        </tr>
                    </template>
                </tbody>
            </table>
        </div>

        <EvidencePanel
            v-if="showEvidence"
            embedded
            compact
            form-heading="Evidence (optional)"
            v-model:title="evidence.title"
            v-model:description="evidence.description"
            v-model:files="evidence.files"
        />

        <InputError :message="errors.entries" />

        <div
            v-if="errorList.length"
            class="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900"
        >
            <p class="font-semibold">Couldn't save — please fix these fields:</p>
            <ul class="mt-2 list-disc space-y-1 pl-5">
                <li v-for="(msg, key) in errorList" :key="key">{{ msg }}</li>
            </ul>
        </div>

        <div class="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:flex-wrap">
            <PrimaryButton type="button" class="w-full justify-center sm:w-auto" :disabled="processing" @click="$emit('submit')">
                {{ processing ? 'Saving…' : submitLabel }}
            </PrimaryButton>
            <SecondaryButton v-if="showCancel" type="button" class="w-full justify-center sm:w-auto" :disabled="processing" @click="$emit('cancel')">
                Cancel
            </SecondaryButton>
        </div>
    </div>
</template>
