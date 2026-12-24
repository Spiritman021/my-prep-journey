import { useDraggable } from '@dnd-kit/core'
import { useState } from 'react'
import { watchCourses } from '../data/courses'
import type { useClassProgress } from '../hooks/useClassProgress'
import { useSubscription } from '../hooks/useSubscription'
import { isClassDone, lessonKey, type Completion } from '../lib/classes'
import { dataErrorMessage } from '../lib/errors'
import type { Course, Lesson } from '../types'
import { DragHandle, rowListeners, type DragItem } from './dragAndDrop'
import { Button, Card, Choice, ErrorNotice, Icon, IconButton, Loading } from './ui'

interface ClassListProps {
  progress: ReturnType<typeof useClassProgress>
  onPlan: (lesson: Lesson) => void
  onDone: (courseId: string, title: string) => void
  onUndo: (courseId: string, title: string, completions: readonly Completion[]) => void
}

/**
 * Classes to drag into the timetable, first class at the top. One list shows at a time, so the
 * days stay close enough to drag to.
 */
export function ClassList({ progress, onPlan, onDone, onUndo }: ClassListProps) {
  const courses = useSubscription<Course[]>(watchCourses)
  const [chosen, setChosen] = useState<string | null>(null)
  const course = courses.data?.find(({ id }) => id === chosen) ?? courses.data?.[0]
  const completionsOf = (title: string) =>
    (course && progress.completions.get(lessonKey({ title, subject: course.subject }))) ?? []
  const isDone = (title: string) =>
    course !== undefined && isClassDone(title, completionsOf(title), progress.marks?.get(course.id))
  if (courses.data?.length === 0) return null
  return (
    <Card title="Classes">
      {courses.loading ? (
        <Loading label="Loading the classes" />
      ) : courses.data === undefined || course === undefined ? (
        <ErrorNotice message={dataErrorMessage(courses.error)} onRetry={courses.retry} />
      ) : (
        <>
          <p className="text-muted">Drag a class onto a day in your timetable, or press Plan.</p>
          {courses.data.length > 1 && (
            <div className="mt-3">
              <Choice
                label="Class list"
                options={courses.data.map(({ id, name }) => ({ value: id, label: name }))}
                selected={[course.id]}
                single
                onChange={([id]) => id && setChosen(id)}
              />
            </div>
          )}
          <section key={course.id} className="mt-3" aria-label={course.name}>
            <h3 className="flex justify-between gap-3 font-semibold">
              {course.name}
              <span className="font-normal text-muted">
                {course.classes.filter(isDone).length} of {course.classes.length} done
              </span>
            </h3>
            {progress.error !== undefined && (
              <ErrorNotice message="Your finished classes could not be loaded." onRetry={progress.retry} />
            )}
            <ol className="mt-2 max-h-80 overflow-y-auto overscroll-contain rounded-xl border border-line px-3">
              {course.classes.map((title, i) => (
                <ClassRow
                  key={title}
                  id={`class/${course.id}/${i}`}
                  number={i + 1}
                  lesson={{ title, subject: course.subject }}
                  done={isDone(title)}
                  onPlan={onPlan}
                  onDone={() => onDone(course.id, title)}
                  onUndo={() => onUndo(course.id, title, completionsOf(title))}
                />
              ))}
            </ol>
          </section>
        </>
      )}
    </Card>
  )
}

interface ClassRowProps {
  id: string
  number: number
  lesson: Lesson
  done: boolean
  onPlan: (lesson: Lesson) => void
  onDone: () => void
  onUndo: () => void
}

function ClassRow({ id, number, lesson, done, onPlan, onDone, onUndo }: ClassRowProps) {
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
      <div className="min-w-0 flex-1">
        <p className={`break-words ${done ? 'text-muted line-through' : ''}`}>{lesson.title}</p>
        {done && (
          <p className="flex items-center gap-1 text-sm font-medium text-accent">
            <Icon name="check" className="size-4" />
            Done
          </p>
        )}
      </div>
      {/* One above the other on a phone, to leave room for the name. */}
      <div className="flex shrink-0 flex-col items-center sm:flex-row">
        <Button variant="quiet" aria-label={`Plan class: ${lesson.title}`} onClick={() => onPlan(lesson)}>
          Plan
        </Button>
        {done ? (
          <IconButton icon="undo" label={`Mark class as not done: ${lesson.title}`} onClick={onUndo} />
        ) : (
          <IconButton icon="check" label={`Mark class done: ${lesson.title}`} onClick={onDone} />
        )}
      </div>
    </li>
  )
}
