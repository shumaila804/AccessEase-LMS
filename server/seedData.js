import { course1 } from './courses/course1.js'
import { course2 } from './courses/course2.js'
import { course3 } from './courses/course3.js'
import { course4 } from './courses/course4.js'
import { course5 } from './courses/course5.js'

export function formatLessonMarkdown(lesson) {
  return [
    `## Detailed Introduction\n${lesson.intro}`,
    `## Learning Objectives\n${lesson.objectives.map((o, i) => `${i + 1}. ${o}`).join('\n')}`,
    `## Explanation of Important Concepts\n${lesson.concepts}`,
    `## Technical Terminology\n${lesson.terminology.map(([term, def]) => `- **${term}**: ${def}`).join('\n')}`,
    `## ${lesson.stepsTitle || 'Step-by-Step Technical Explanation'}\n${lesson.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
    `## ${lesson.exampleTitle || 'Practical Examples & Safe Lab Activity'}\n${lesson.example}`,
    `## ${lesson.scenarioTitle || 'Real-World Security Scenario'}\n${lesson.scenario}`,
    `## Key Takeaways\n${lesson.takeaways.map(t => `- ${t}`).join('\n')}`,
    `## Further Reading & References\n${lesson.references.map(r => `- ${r}`).join('\n')}`
  ].join('\n\n')
}

export const allCourses = [course1, course2, course3, course4, course5]
