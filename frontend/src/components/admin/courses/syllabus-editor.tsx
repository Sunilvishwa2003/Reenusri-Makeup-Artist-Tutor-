"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/form-field";
import { useUnsavedGuard } from "@/components/admin/cms/use-unsaved-guard";
import { saveCourseSyllabus } from "@/lib/courses/admin-actions";
import type { CourseModule, CourseTopic } from "@reenusri/shared/types/course";

type Topic = CourseTopic & { key: string };
type Lesson = Omit<CourseModule, "topics"> & { key: string; topics: Topic[] };

function move<T>(items: T[], index: number, offset: -1 | 1) {
  const destination = index + offset;
  if (destination < 0 || destination >= items.length) return items;
  const next = [...items];
  [next[index], next[destination]] = [next[destination], next[index]];
  return next;
}

export function CourseSyllabusEditor({ id, revision, initial }: Readonly<{ id: string; revision: string; initial: CourseModule[] }>) {
  const [modules, setModules] = useState<Lesson[]>(() => initial.map((item, index) => ({
    ...item, key: item.id ?? `module-${index}`, topics: item.topics.map((topic, topicIndex) => ({ ...topic, key: topic.id ?? `topic-${topicIndex}` })),
  })));
  const [dirty, setDirty] = useState(false);
  const [result, submit, pending] = useActionState(saveCourseSyllabus.bind(null, id, revision), {});
  const editor = useRef<HTMLFormElement>(null);
  useUnsavedGuard(dirty, editor);

  function change(update: (previous: Lesson[]) => Lesson[]) {
    setDirty(true);
    setModules(update);
  }

  function edit(index: number, changes: Partial<Lesson>) {
    change(previous => previous.map((item, at) => at === index ? { ...item, ...changes } : item));
  }

  function editTopic(moduleIndex: number, topicIndex: number, changes: Partial<Topic>) {
    edit(moduleIndex, { topics: modules[moduleIndex].topics.map((topic, index) => index === topicIndex ? { ...topic, ...changes } : topic) });
  }

  return <form action={submit} className="space-y-4" ref={editor} onSubmit={event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => submit(form));
  }}>
    <input name="syllabus" type="hidden" value={JSON.stringify(modules)} />
    {!modules.length && <p className="rounded-xl border border-line bg-surface p-4 text-sm text-muted">No syllabus modules yet.</p>}
    {modules.map((item, index) => <fieldset className="min-w-0 space-y-4 rounded-xl border border-line bg-surface p-4 sm:p-6" key={item.key}>
      <legend className="px-2 font-display text-xl text-inverse">Module {index + 1}</legend>
      <div className="flex flex-wrap gap-2">
        <Button aria-label={`Move module ${index + 1} up`} disabled={pending || index === 0} onClick={() => change(previous => move(previous, index, -1))} size="sm" variant="outline">Move up</Button>
        <Button aria-label={`Move module ${index + 1} down`} disabled={pending || index === modules.length - 1} onClick={() => change(previous => move(previous, index, 1))} size="sm" variant="outline">Move down</Button>
        <Button aria-label={`Remove module ${index + 1}`} disabled={pending} onClick={() => {
          if (!item.id || window.confirm("Remove this module and its topics when you save?")) change(previous => previous.filter((_, at) => at !== index));
        }} size="sm" variant="ghost">Remove module</Button>
      </div>
      <div className="grid items-start gap-4 sm:grid-cols-[2fr_1fr]">
        <Input disabled={pending} label="Module title" maxLength={160} onChange={event => edit(index, { title: event.target.value })} required value={item.title} />
        <Select disabled={pending} label="Module visibility" onChange={event => edit(index, { publication_status: event.target.value === "published" ? "published" : "draft" })}
          value={item.publication_status}><option value="draft">Draft</option><option value="published">Published</option></Select>
        <Textarea disabled={pending} fieldClassName="sm:col-span-2" label="Module description (optional)" maxLength={2000}
          onChange={event => edit(index, { description: event.target.value })} rows={3} value={item.description} />
      </div>
      <div className="space-y-3">
        <h2 className="font-display text-xl text-inverse">Training topics</h2>
        {item.topics.map((topic, i) => <fieldset className="min-w-0 space-y-3 rounded-lg border border-line bg-background p-3 sm:p-4" key={topic.key}>
          <legend className="px-1 text-sm font-semibold">Topic {i + 1}</legend>
          <Input disabled={pending} label="Topic title" maxLength={400} onChange={event => editTopic(index, i, { title: event.target.value })} required value={topic.title} />
          <Textarea disabled={pending} label="Topic description (optional)" maxLength={1000} onChange={event => editTopic(index, i, { description: event.target.value })} rows={2} value={topic.description} />
          <div className="flex flex-wrap gap-2">
            <Button aria-label={`Move topic ${i + 1} up`} disabled={pending || i === 0} onClick={() => edit(index, { topics: move(item.topics, i, -1) })} size="sm" variant="outline">Move up</Button>
            <Button aria-label={`Move topic ${i + 1} down`} disabled={pending || i === item.topics.length - 1} onClick={() => edit(index, { topics: move(item.topics, i, 1) })} size="sm" variant="outline">Move down</Button>
            <Button aria-label={`Remove topic ${i + 1}`} disabled={pending} onClick={() => edit(index, { topics: item.topics.filter((_, at) => at !== i) })} size="sm" variant="ghost">Remove topic</Button>
          </div>
        </fieldset>)}
        <Button disabled={pending || item.topics.length >= 50} onClick={() => edit(index, { topics: [...item.topics, { key: crypto.randomUUID(), title: "", description: "" }] })}
          size="sm" variant="outline">Add topic</Button>
      </div>
    </fieldset>)}
    {result.error && <p className="text-sm text-error" role="alert">{result.error}</p>}
    <div className="flex flex-wrap gap-3">
      <Button disabled={pending || modules.length >= 30} onClick={() => {
        const key = crypto.randomUUID();
        change(previous => [...previous, { key, title: "", description: "", publication_status: "draft", topics: [] }]);
      }} variant="outline">Add module</Button>
      <Button disabled={pending || !dirty} type="submit">{pending ? "Saving…" : "Save syllabus"}</Button>
    </div>
  </form>;
}
