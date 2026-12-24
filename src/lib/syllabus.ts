import { SUBJECTS, type Subject, type Topic, type TopicStatus } from '../types'
import { cleanText } from './plan'

export const MAX_TOPIC_NAME = 80
export const MAX_OWN_TOPICS = 100

export const STATUS_LABELS: Record<TopicStatus, string> = {
  new: 'Not started',
  learning: 'Learning',
  revised: 'Revised',
}

/** Topics that are common in IBPS, SBI and RBI exams. Users add what their exam has besides. */
const COMMON_TOPICS: Record<Subject, readonly string[]> = {
  Quant: [
    'Simplification and approximation',
    'Number series',
    'Quadratic equations',
    'Percentage',
    'Ratio and proportion',
    'Averages',
    'Ages',
    'Partnership',
    'Profit, loss and discount',
    'Simple and compound interest',
    'Mixtures and alligation',
    'Time and work',
    'Pipes and cisterns',
    'Time, speed and distance',
    'Boats and streams',
    'Mensuration',
    'Permutation, combination and probability',
    'Data interpretation',
    'Caselet DI',
    'Data sufficiency',
  ],
  Reasoning: [
    'Linear seating arrangement',
    'Circular seating arrangement',
    'Floor and box puzzles',
    'Scheduling puzzles',
    'Syllogism',
    'Inequality',
    'Coding and decoding',
    'Blood relations',
    'Direction and distance',
    'Order and ranking',
    'Alphanumeric series',
    'Input and output',
    'Data sufficiency',
    'Statement and assumption',
    'Statement and conclusion',
    'Cause and effect',
  ],
  English: [
    'Reading comprehension',
    'Cloze test',
    'Error spotting',
    'Sentence improvement',
    'Fill in the blanks',
    'Para jumbles',
    'Word swap',
    'Word usage',
    'Phrases and connectors',
    'Vocabulary',
    'Essay and letter writing',
  ],
  'Banking Awareness': [
    'History and structure of Indian banking',
    'RBI and its functions',
    'Monetary policy and rates',
    'Types of bank accounts',
    'Payment systems and digital banking',
    'NPA, SARFAESI and Basel norms',
    'Priority sector lending',
    'Negotiable instruments',
    'Money market and capital market',
    'Financial inclusion schemes',
    'NABARD, SIDBI, SEBI and other bodies',
    'Budget and economy terms',
    'Banking abbreviations',
  ],
  'Current Affairs': [
    'National news',
    'International news',
    'Banking and economy news',
    'Government schemes',
    'Appointments and resignations',
    'Awards and honours',
    'Sports',
    'Summits and agreements',
    'Reports and indices',
    'Books and authors',
    'Important days',
    'Defence and science',
  ],
}

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-')

/** Ids are made from the names, so renaming a common topic would lose its saved status. */
export const commonTopics: readonly Topic[] = SUBJECTS.flatMap((subject) =>
  COMMON_TOPICS[subject].map((name) => ({
    id: `${slug(subject)}_${slug(name)}`,
    name,
    subject,
    status: 'new' as const,
  })),
)

const commonIds = new Set(commonTopics.map((t) => t.id))
export const isOwnTopic = (topic: Topic) => !commonIds.has(topic.id)

/** The common topics with their saved status, then the user's own in the order added. */
export function allTopics(saved: readonly Topic[]): Topic[] {
  const status = new Map(saved.map((t) => [t.id, t.status]))
  return [
    ...commonTopics.map((t) => ({ ...t, status: status.get(t.id) ?? t.status })),
    ...saved.filter(isOwnTopic).sort((a, b) => a.id.localeCompare(b.id)),
  ]
}

export const revisedCount = (topics: readonly Topic[]) =>
  topics.filter((t) => t.status === 'revised').length

export function topicError(name: string, inSubject: readonly Topic[]): string | null {
  const wanted = cleanText(name, MAX_TOPIC_NAME).toLowerCase()
  if (!wanted) return 'Enter the topic.'
  if (inSubject.some((t) => t.name.toLowerCase() === wanted)) return 'This topic is already listed.'
  return null
}
