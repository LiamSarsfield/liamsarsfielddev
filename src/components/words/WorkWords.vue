<template>
  <h1>{{ work.title ?? work.name }}</h1>
  <p>{{ job.name }}, {{ years(job) }}</p>
  <p v-for="point in work.points" :key="point">{{ point }}</p>
  <p v-if="work.result" class="lit">{{ resultLine(work) }}</p>
  <template v-if="work.example">
    <p v-if="statusOf(work, state)" class="lit example" role="status">
      {{ statusOf(work, state) }}
    </p>
    <input
      v-if="scene?.slider"
      class="needs-ship"
      type="range"
      min="0"
      max="100"
      :value="state.level * 100"
      :aria-label="`${work.name}: ${ui.moveIt}`"
      @input="slideTo(Number(($event.target as HTMLInputElement).value) / 100)"
    />
    <div v-if="work.example.controls.length" class="tags">
      <template v-for="(control, index) in work.example.controls" :key="control.label">
        <button
          type="button"
          :class="{ 'needs-ship': !('command' in control) }"
          :data-key="`control:${index}`"
          :aria-pressed="'step' in control ? state.step === control.step : undefined"
          @click="press(control)"
        >
          {{ control.label }}
        </button>
      </template>
    </div>
    <ul class="without-ship points">
      <li v-for="caption in work.example.captions" :key="caption">
        {{ caption }}
      </li>
    </ul>
  </template>
  <ul v-if="work.links" class="rows">
    <li v-for="link in work.links" :key="link.href">
      <OutsideLink :link="link"
        >{{ link.name }}<small>{{ link.about }}</small></OutsideLink
      >
    </li>
  </ul>
  <div class="tags">
    <SiteLink v-if="before" :to="{ page: 'work', job: job.slug, work: before.slug }"
      >‹ {{ before.name }}</SiteLink
    >
    <SiteLink :to="{ page: 'job', job: job.slug }">{{ ui.allOf }} {{ job.name }}</SiteLink>
    <SiteLink v-if="after" :to="{ page: 'work', job: job.slug, work: after.slug }"
      >{{ after.name }} ›</SiteLink
    >
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { ui } from '../../content';
import { sceneOf, statusOf } from '../../site/example';
import { jobBy, resultLine, workBy, years } from '../../site/lookup';
import { useSite } from '../../site/site';
import OutsideLink from '../OutsideLink.vue';
import SiteLink from '../SiteLink.vue';

const props = defineProps<{ jobSlug: string; workSlug: string }>();

const { state, press, slideTo } = useSite();
const job = computed(() => jobBy(props.jobSlug)!);
const work = computed(() => workBy(props.jobSlug, props.workSlug)!);
const scene = computed(() => sceneOf(work.value));
const at = computed(() => job.value.work.indexOf(work.value));
const before = computed(() => job.value.work[at.value - 1]);
const after = computed(() => job.value.work[at.value + 1]);
</script>
