"use client";

import { useId } from "react";
import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "@/components/icons";
import { cn } from "@/lib/cn";

/**
 * Drag-and-drop list built on dnd-kit.
 * - Drag the whole row: mouse (move 5px), touch (press and hold), or keyboard (focus row, Space, arrows, Space).
 * - Each list has its own DndContext, so a nested list (subcategories) never mixes with its parent list.
 * renderItem(item, { handle, isDragging }) — `handle` is the grip icon (a visual cue) to place in the row.
 */
export function SortableList({ items, onReorder, renderItem, className, itemClassName, disabled = false }) {
  const contextId = useId(); // stable ids keep server and client markup identical
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const ids = items.map((item) => item.id);

  function onDragEnd({ active, over }) {
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(active.id);
    const to = ids.indexOf(over.id);
    if (from < 0 || to < 0) return;
    onReorder(arrayMove(ids, from, to));
  }

  return (
    <DndContext id={contextId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy} disabled={disabled}>
        <ul className={className} style={{ userSelect: "none", WebkitUserSelect: "none" }}>
          {items.map((item) => (
            <SortableRow key={item.id} id={item.id} className={itemClassName} disabled={disabled}>
              {(rowProps) => renderItem(item, rowProps)}
            </SortableRow>
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function SortableRow({ id, className, disabled, children }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled });

  // The grip is only a visual cue: the whole row is the drag surface (admins grab the name, not a tiny icon).
  // A 5px move is needed before a drag starts, so Edit / Delete still work as normal clicks.
  // A nested list's rows win over their parent row (dnd-kit lets the innermost row claim the press).
  const handle = (
    <span
      aria-hidden="true"
      className={cn("shrink-0 rounded-md p-1 text-slate-400", disabled ? "opacity-40" : "group-hover/row:text-slate-600")}
    >
      <GripVertical size={16} />
    </span>
  );

  // Stop the browser from starting a text selection (or a native text drag) on press:
  // otherwise Chrome highlights the row text and dnd-kit never gets the mouse moves.
  // Buttons/links keep their default so Edit / Delete still behave normally.
  // dnd-kit ignores presses that are already defaultPrevented, so hand it the press first.
  function onMouseDown(event) {
    listeners?.onMouseDown?.(event);
    if (!disabled && event.button === 0 && !event.target.closest("button, a, input, textarea, select")) {
      event.preventDefault();
      window.getSelection()?.removeAllRanges();
    }
  }

  return (
    <li
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onMouseDown={onMouseDown}
      onDragStart={(event) => event.preventDefault()}
      aria-roledescription="draggable row"
      aria-label="Drag to reorder"
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
        userSelect: "none",
        WebkitUserSelect: "none",
        touchAction: "manipulation",
      }}
      className={cn(
        "group/row select-none outline-none focus-visible:ring-2 focus-visible:ring-indigo-400",
        !disabled && "cursor-grab active:cursor-grabbing",
        className,
        isDragging && "relative z-10 rounded-xl bg-white shadow-lg ring-2 ring-indigo-300"
      )}
    >
      {children({ handle, isDragging })}
    </li>
  );
}
