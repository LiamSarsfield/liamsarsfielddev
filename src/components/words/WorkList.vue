<template>
  <ul class="rows">
    <li v-for="item in items" :key="item.job.slug + item.work.slug">
      <SiteLink :to="{ page: 'work', job: item.job.slug, work: item.work.slug }"
        >{{ item.work.name }}<small>{{ showJob ? item.job.name : item.work.summary }}</small
        ><small v-if="item.work.result && !showJob" class="lit">{{
          resultLine(item.work)
        }}</small></SiteLink
      >
    </li>
  </ul>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { jobBy, resultLine, workBy } from '../../site/lookup';
import SiteLink from '../SiteLink.vue';

/** Each entry is a job's slug, then the work's. */
const { work, showJob = false } = defineProps<{ work: [string, string][]; showJob?: boolean }>();

const items = computed(() =>
  work.map(([job, item]) => ({ job: jobBy(job)!, work: workBy(job, item)! })),
);
</script>
