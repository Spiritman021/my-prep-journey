import { useDraggable } from '@dnd-kit/core'
import { watchCourses } from '../data/courses'
import { useSubscription } from '../hooks/useSubscription'
import { dataErrorMessage } from '../lib/errors'
import type { Course, Lesson } from '../types'
import { DragHandle, rowListeners, type DragItem } from './dragAndDrop'
import { Button, Card, ErrorNotice, Loading } from './ui'

/** Classes to drag into the timetable, first class at the top. */
export function ClassList({ onPlan }: { onPlan: (lesson: Lesson) => void }) {
  const courses = useSubscription<Course[]>(watchCourses)
  if (courses.data?.length === 0) return null
  return (
    <Card title="Classes">
      {courses.loading ? (
        <Loading label="Loading the classes" />
      ) : courses.data === undefined ? (
        <ErrorNotice message={dataErrorMessage(courses.error)} onRetry={courses.retry} />
      ) : (
        <>
          <p className="text-muted">Drag a class onto a day in your timetable, or press Plan.</p>
          {courses.data.map((course) => (
            <section key={course.id} className="mt-3" aria-label={course.name}>
              <h3 className="flex justify-between gap-3 font-semibold">
                {course.name}
                <span className="font-normal text-muted">{course.classes.length} classes</span>
              </h3>
              <ol className="mt-2 max-h-80 overflow-y-auto overscroll-contain rounded-xl border border-line px-3">
                {course.classes.map((title, i) => (
                  <ClassRow
                    key={title}
                    id={`class/${course.id}/${i}`}
                    number={i + 1}
                    lesson={{ title, subject: course.subject }}
                    onPlan={onPlan}
                  />
                ))}
              </ol>
            </section>
          ))}
        </>
      )}
    </Card>
  )
}

interface ClassRowProps {
  id: string
  number: number
  lesson: Lesson
  onPlan: (lesson: Lesson) => void
}

function ClassRow({ id, number, lesson, onPlan }: ClassRowProps) {
  const item: DragItem = { kind: 'class', label: lesson.title, lesson }
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({ id, data: item })
  return (
    <li
      ref={setNodeRef}
      {...rowListeners(listeners)}
      className={`flex cursor-grab items-center gap-1 border-b border-line py-2 last:border-0 ${
        isDragging ? 'opacity-40' : ''
      }`}
    >
      <DragHandle label={lesson.title} attributes={attributes} listeners={listeners} />
      <span className="w-6 shrink-0 text-sm text-muted tabular-nums">{number}.</span>
      <p className="min-w-0 flex-1 break-words">{lesson.title}</p>
      <Button variant="quiet" aria-label={`Plan class: ${lesson.title}`} onClick={() => onPlan(lesson)}>
        Plan
      </Button>
    </li>
  )
}
