<template>
  <main :id="state.route.page === 'plain' ? 'words' : undefined" class="plain" tabindex="-1">
    <button
      v-if="state.route.page === 'plain'"
      type="button"
      class="button can-have-ship"
      @click="bringBack"
    >
      {{ ui.bringBack }}
    </button>
    <h1>{{ site.name }}</h1>
    <p>{{ site.role }}. {{ site.place }}.</p>
    <p class="plain-links">
      <OutsideLink v-for="link in links" :key="link.href" :link="link" />
    </p>
    <section v-for="job in [...jobs].reverse()" :key="job.slug">
      <h2>
        {{ job.name }} <small>{{ years(job) }}</small>
      </h2>
      <p>
        {{ job.role }}<template v-if="job.note">. {{ job.note }}</template>
      </p>
      <ul>
        <li v-for="work in job.work" :key="work.slug">
          <b>{{ work.name }}.</b> {{ work.points.join(' ') }}
          <mark v-if="work.result">{{ resultLine(work) }}</mark>
          <template v-for="link in work.links" :key="link.href">
            {{ ' ' }}<OutsideLink :link="link"
          /></template>
        </li>
      </ul>
      <p>{{ ui.toolsUsed }}: {{ toolsOf(job).join(', ') }}</p>
    </section>
    <section>
      <h2>{{ projects.title }}</h2>
      <ul>
        <li v-for="side in sideProjects" :key="side.name">
          <OutsideLink :link="side" />. {{ side.about }}.
          <template v-for="link in side.links" :key="link.href">
            <OutsideLink :link="link" />, {{ link.about }}.
          </template>
        </li>
      </ul>
    </section>
  </main>
</template>

<script setup lang="ts">
import { jobs, links, projects, sideProjects, site, ui } from '../content';
import { resultLine, toolsOf, years } from '../site/lookup';
import { useSite } from '../site/site';
import OutsideLink from './OutsideLink.vue';

const { state, bringBack } = useSite();
</script>
