<template>
  <h1>{{ quiz.title.join(' ') }}</h1>
  <template v-if="pictures">
    <p class="lit">{{ quiz.page(state.quiz.page + 1, quizPages.length) }}</p>
    <p role="status">{{ quizLine(state.quiz) }}</p>
    <div v-if="state.quiz.picked < 0" class="tags needs-ship">
      <button
        v-for="(_, index) in pictures"
        :key="index"
        type="button"
        :data-key="`picture:${index}`"
        @click="pickPicture(index)"
      >
        {{ quiz.picture(index + 1) }}
      </button>
    </div>
    <button v-else type="button" class="row" data-key="quiz:next" @click="nextPicture">
      {{ state.quiz.page < quizPages.length - 1 ? quiz.next : quiz.finish }}
    </button>
  </template>
  <template v-else>
    <p class="lit" role="status">{{ quizScore(state.quiz) }}</p>
    <button type="button" class="row" data-key="quiz:again" @click="open({ page: 'quiz' })">
      {{ quiz.again }}
    </button>
  </template>
  <p>{{ quiz.about }}</p>
  <div class="tags">
    <SiteLink :to="{ page: 'work', job: 'automattic', work: 'lcp-images' }">{{
      quiz.work
    }}</SiteLink>
  </div>
  <ul class="without-ship points">
    <li v-for="lesson in quiz.lessons" :key="lesson">{{ lesson }}</li>
  </ul>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { quiz } from '../../content';
import { quizLine, quizPages, quizScore } from '../../site/quiz';
import { useSite } from '../../site/site';
import SiteLink from '../SiteLink.vue';

const { state, open, pickPicture, nextPicture } = useSite();
const pictures = computed(() => quizPages[state.quiz.page]);
</script>
