<template>
  <h1>{{ job.name }}</h1>
  <p>
    {{ job.role }}, {{ years(job) }}<template v-if="job.note">. {{ job.note }}</template>
  </p>
  <WorkList :work="job.work.map((item) => [job.slug, item.slug])" />
  <template v-if="job.work.some((item) => item.myPart)">
    <button type="button" class="row" data-key="my-part" @click="toggleMyPart">
      {{ state.showMyPart ? ui.showTheWork : ui.showMyPart }}
    </button>
    <ul v-if="state.showMyPart" class="points">
      <li v-for="item in job.work" :key="item.slug">{{ item.name }}: {{ item.myPart }}</li>
    </ul>
  </template>
  <h2>{{ ui.toolsUsed }}</h2>
  <ToolTags :tools="toolsOf(job)" />
  <template v-if="job.layout === 'field'">
    <p>{{ tools.sinceQuestion }}</p>
    <div class="tags">
      <button
        v-for="(item, index) in jobs"
        :key="item.slug"
        type="button"
        :data-key="`since:${index}`"
        :aria-pressed="state.since === index"
        @click="state.since = index"
      >
        {{ item.name }}
      </button>
    </div>
    <p role="status">{{ kept.join(', ') || tools.noneInLayer }}</p>
  </template>
  <div class="tags">
    <SiteLink v-if="before" :to="{ page: 'job', job: before.slug }">‹ {{ before.name }}</SiteLink>
    <SiteLink v-if="after" :to="{ page: 'job', job: after.slug }">{{ after.name }} ›</SiteLink>
    <SiteLink v-else :to="{ page: 'next' }">{{ next.title }} ›</SiteLink>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { jobs, next, tools, ui } from '../../content';
import { jobBy, toolsOf, usedAt, years } from '../../site/lookup';
import { useSite } from '../../site/site';
import SiteLink from '../SiteLink.vue';
import ToolTags from './ToolTags.vue';
import WorkList from './WorkList.vue';

const props = defineProps<{ slug: string }>();

const { state } = useSite();
const job = computed(() => jobBy(props.slug)!);
const at = computed(() => jobs.indexOf(job.value));
const before = computed(() => jobs[at.value - 1]);
const after = computed(() => jobs[at.value + 1]);
const kept = computed(() =>
  toolsOf(job.value).filter((tool) =>
    jobs.slice(0, state.since + 1).every((stop) => usedAt(stop, tool)),
  ),
);

function toggleMyPart() {
  state.showMyPart = !state.showMyPart;
}
</script>
