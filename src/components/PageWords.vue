<template>
  <main id="words" class="words" tabindex="-1" @focusin="light" @focusout="state.focused = null">
    <HomeWords v-if="route.page === 'home' || route.page === 'follow'" />
    <JobWords v-else-if="route.page === 'job'" :slug="route.job" />
    <WorkWords v-else-if="route.page === 'work'" :job-slug="route.job" :work-slug="route.work" />
    <NextWords v-else-if="route.page === 'next'" />
    <ToolsWords v-else-if="route.page === 'tools'" />
    <ToolWords v-else-if="route.page === 'tool'" :tool="route.tool" />
    <CompareWords
      v-else-if="route.page === 'compare'"
      :from-slug="route.from"
      :to-slug="route.to"
    />
    <ProjectWords v-else-if="route.page === 'projects'" />
    <InfoWords v-else-if="route.page === 'info'" />
    <template v-else-if="route.page === 'links'">
      <h1>{{ linksPage.title }}</h1>
      <p>{{ linksPage.about }}</p>
      <LinkRows :links="links" />
    </template>
    <HelpWords v-else-if="route.page === 'help'" />
    <ShipWords v-else-if="route.page === 'ship'" :slug="route.job" />
    <MatchWords v-else-if="route.page === 'match'" />
    <QuizWords v-else-if="route.page === 'quiz'" />
    <FlyWords v-else-if="route.page === 'fly'" />
    <UnknownWords v-else-if="route.page === 'unknown'" :typed="route.typed" />
  </main>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { links, linksPage } from '../content';
import { useSite } from '../site/site';
import CompareWords from './words/CompareWords.vue';
import FlyWords from './words/FlyWords.vue';
import HelpWords from './words/HelpWords.vue';
import HomeWords from './words/HomeWords.vue';
import InfoWords from './words/InfoWords.vue';
import JobWords from './words/JobWords.vue';
import LinkRows from './words/LinkRows.vue';
import MatchWords from './words/MatchWords.vue';
import NextWords from './words/NextWords.vue';
import ProjectWords from './words/ProjectWords.vue';
import QuizWords from './words/QuizWords.vue';
import ShipWords from './words/ShipWords.vue';
import ToolsWords from './words/ToolsWords.vue';
import ToolWords from './words/ToolWords.vue';
import UnknownWords from './words/UnknownWords.vue';
import WorkWords from './words/WorkWords.vue';

const { state } = useSite();
const route = computed(() => state.route);

function light(event: FocusEvent) {
  const element = event.target as Element;
  // The match page's form lies over the glass, but only for someone close to it.
  if (element.closest('form')) state.near = true;
  const target = element.closest<HTMLElement>('a, input, button:not([type="submit"])');
  state.focused = target && {
    key: target.dataset.key ?? '',
    label: target.ariaLabel ?? target.firstChild?.textContent?.trim() ?? '',
    onGlass: false,
  };
}
</script>
