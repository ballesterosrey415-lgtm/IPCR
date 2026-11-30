<script setup>
import AppIcon from '@/Components/AppIcon.vue';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout.vue';
import { formatOpcrPeriod, groupFormRows } from '@/utils/ipcrFormEntries';
import { Head, Link } from '@inertiajs/vue3';
import { computed } from 'vue';

const props = defineProps({
    template: {
        type: Object,
        required: true,
    },
});

const grouped = computed(() => groupFormRows(props.template.items || []));

function display(value) {
    return value != null && value !== '' ? value : '';
}

function printForm() {
    window.print();
}
</script>

<template>
    <Head :title="template.title || 'OPCR form'" />

    <AuthenticatedLayout>
        <template #header>
            <div class="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 class="text-xl font-semibold leading-tight text-gray-800">{{ template.title || 'IPCR form' }}</h2>
                    <p class="mt-1 text-sm text-gray-500">
                        {{ template.period_label }} · Core {{ Number(template.weight_summary?.core || 0).toFixed(0) }}%
                        / Strategic {{ Number(template.weight_summary?.strategic || 0).toFixed(0) }}%
                    </p>
                </div>
                <div class="flex flex-wrap gap-2">
                    <Link
                        :href="route('admin.forms.edit', template.id)"
                        class="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                        <AppIcon name="pencil" class="h-4 w-4" />
                        Edit
                    </Link>
                    <Link
                        :href="`${route('dashboard')}?tab=forms`"
                        class="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                        <AppIcon name="arrow-left" class="h-4 w-4" />
                        Back to forms
                    </Link>
                </div>
            </div>
        </template>

        <div class="ipcr-print-shell bg-slate-100 py-6 sm:py-8">
            <div class="mx-auto max-w-[1600px] space-y-4 px-3 sm:px-6 lg:px-8">
                <div class="no-print flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-sm">
                    <p>
                        Employees choose this form themselves. Their copy can be edited; this original stays unchanged.
                    </p>
                    <button
                        type="button"
                        class="rounded-md border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                        @click="printForm"
                    >
                        Print form
                    </button>
                </div>

                <section class="ipcr-paper overflow-x-auto border border-slate-300 bg-white px-5 py-6 shadow-sm sm:px-8">
                    <div class="mx-auto min-w-[1100px]">
                        <div class="text-right text-xs font-bold">
                            FORM 3. OFFICE PERFORMANCE COMMITMENT AND REVIEW (OPCR)
                        </div>
                        <p class="mt-5 text-xs leading-relaxed text-justify">
                            I, {{ template.director_name }}, Director IV of CHEDRO MIMAROPA, commit to deliver and agree to be rated on the attainment of the following targets in accordance with the indicated measures for the period of
                            <strong>{{ formatOpcrPeriod(template.evaluation_year, template.included_quarters) }}</strong>.
                        </p>
                        <div class="mt-4 grid grid-cols-3 gap-4 text-center text-[10px]">
                            <div>
                                <div class="flex h-12 items-end justify-center">
                                    <img
                                        v-if="template.directorSignatureUrl"
                                        :src="template.directorSignatureUrl"
                                        :alt="`${template.director_name} e-signature`"
                                        class="max-h-10 max-w-full object-contain"
                                    />
                                </div>
                                <div class="border-t border-black pt-1.5">
                                    {{ template.director_name }}<br />Director IV<br />Date: {{ template.opcrDate }}
                                </div>
                            </div>
                            <div>
                                <div class="flex h-12 items-end justify-center">
                                    <img
                                        v-if="template.chairpersonSignatureUrl"
                                        :src="template.chairpersonSignatureUrl"
                                        :alt="`${template.chairperson_name} e-signature`"
                                        class="max-h-10 max-w-full object-contain"
                                    />
                                </div>
                                <div class="border-t border-black pt-1.5">
                                    Approved by:<br /><strong>{{ template.chairperson_name }}</strong><br />Chairperson
                                </div>
                            </div>
                            <div class="border-t border-black pt-1.5">
                                Date Approved: {{ template.opcrDate }}<br />
                                <strong>Rating Scale</strong><br />
                                5 Outstanding · 4 Very Satisfactory · 3 Satisfactory · 2 Unsatisfactory · 1 Poor
                            </div>
                        </div>

                        <table class="mt-5 w-full table-fixed border-collapse text-[10px] leading-tight">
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
                            <thead class="bg-slate-100 text-center font-bold uppercase">
                                <tr>
                                    <th class="border border-black px-1.5 py-1" rowspan="2">Major Final Outputs</th>
                                    <th class="border border-black px-1.5 py-1" rowspan="2">Success Indicators<br />(Targets / Measures)</th>
                                    <th class="border border-black px-1.5 py-1" rowspan="2">Allotted Budget</th>
                                    <th class="border border-black px-1.5 py-1" rowspan="2">Divisions Accountable</th>
                                    <th class="border border-black px-1.5 py-1" rowspan="2">Actual Accomplishments</th>
                                    <th class="border border-black px-1.5 py-1" colspan="3">Rating</th>
                                    <th class="border border-black px-1.5 py-1" rowspan="2">Average</th>
                                    <th class="border border-black px-1.5 py-1" rowspan="2">Remarks</th>
                                </tr>
                                <tr>
                                    <th class="border border-black px-1.5 py-1">Quality</th>
                                    <th class="border border-black px-1.5 py-1">Efficiency</th>
                                    <th class="border border-black px-1.5 py-1">Timeliness</th>
                                </tr>
                            </thead>
                            <tbody>
                                <template v-for="groupType in ['core', 'strategic']" :key="groupType">
                                    <template v-for="fnGroup in grouped[groupType]" :key="groupType + '-' + fnGroup.key">
                                        <tr v-for="(item, ri) in fnGroup.items" :key="item.id" class="align-middle">
                                            <td
                                                v-if="ri === 0"
                                                :rowspan="fnGroup.items.length"
                                                class="border border-black px-1.5 py-1.5 font-semibold"
                                            >
                                                {{ fnGroup.title }}
                                            </td>
                                            <td class="whitespace-pre-line border border-black px-1.5 py-1.5">
                                                {{ item.description }}
                                            </td>
                                            <td class="whitespace-pre-line border border-black px-1.5 py-1.5 text-center">{{ display(item.allotted_budget) }}</td>
                                            <td class="whitespace-pre-line border border-black px-1.5 py-1.5">{{ display(item.divisions_accountable) }}</td>
                                            <td class="whitespace-pre-line border border-black px-1.5 py-1.5">{{ display(item.actual_accomplishments) }}</td>
                                            <td class="border border-black px-1.5 py-1.5 text-center">{{ display(item.rating_quality) }}</td>
                                            <td class="border border-black px-1.5 py-1.5 text-center">{{ display(item.rating_efficiency) }}</td>
                                            <td class="border border-black px-1.5 py-1.5 text-center">{{ display(item.rating_timeliness) }}</td>
                                            <td class="border border-black px-1.5 py-1.5 text-center">{{ display(item.average) }}</td>
                                            <td class="whitespace-pre-line border border-black px-1.5 py-1.5">{{ display(item.remarks) }}</td>
                                        </tr>
                                    </template>
                                </template>
                            </tbody>
                        </table>

                        <div class="mt-5 grid gap-4 text-[10px] lg:grid-cols-2">
                            <div>
                                <h3 class="mb-1 text-center font-bold">Interpretation of Overall Rating</h3>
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
                                <h3 class="mb-1 text-center font-bold">Rating by Category</h3>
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
                                            <td v-for="rating in ['quality', 'efficiency', 'timeliness', 'average']" :key="rating" class="border border-black p-1"></td>
                                        </tr>
                                        <tr>
                                            <td colspan="4" class="border border-black p-1 text-right font-bold">Final Average Rating</td>
                                            <td class="border border-black p-1"></td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                        <div class="mt-5 grid grid-cols-2 gap-8 text-center text-[10px]">
                            <div>Assessed by: ____________________________<br /><br />Date: ____________</div>
                            <div>Final Rating by: ____________________________<br /><br />Date: ____________</div>
                        </div>
                    </div>
                </section>
            </div>
        </div>
    </AuthenticatedLayout>
</template>

<style scoped>
@media print {
    @page {
        size: portrait;
        margin: 0.35in;
    }

    :global(body) {
        background: #fff !important;
    }

    :global(nav),
    :global(body header) {
        display: none !important;
    }

    .no-print {
        display: none !important;
    }

    .ipcr-print-shell {
        background: #fff;
        padding: 0;
    }

    .ipcr-paper {
        border: 0;
        box-shadow: none;
        overflow: visible;
        padding: 0;
    }

    .ipcr-paper > div {
        min-width: 0;
    }
}
</style>
