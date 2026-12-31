import React from 'react';
import { ChevronDown, ChevronUp, GripVertical, X } from 'lucide-react';
import { cn } from '../../utils/cn';
import type { HomeWidgetConfig } from '../../utils/homeWidgets';

interface HomeWidgetShellProps {
  config: HomeWidgetConfig;
  isEditing: boolean;
  isDragging?: boolean;
  isDragOver?: boolean;
  onDragStart: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: () => void;
  onDragEnd: () => void;
  onResize: (colSpan: 1 | 2 | 3) => void;
  onHide: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  children: React.ReactNode;
}

const SPAN_CLASSES: Record<1 | 2 | 3, string> = {
  1: 'col-span-1',
  2: 'col-span-1 md:col-span-2 lg:col-span-2',
  3: 'col-span-1 md:col-span-2 lg:col-span-3',
};

/**
 * Wraps each Home dashboard widget.
 * - Default mode: completely invisible wrapper (zero drag handles or borders).
 * - Edit mode: dashed terracotta border, drag handle, 1× | 2× | Full toggle, Hide button,
 *   and disabled inner pointer events so clicks don't accidentally toggle tasks/habits.
 */
export const HomeWidgetShell: React.FC<HomeWidgetShellProps> = ({
  config,
  isEditing,
  isDragging = false,
  isDragOver = false,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onResize,
  onHide,
  onMoveUp,
  onMoveDown,
  canMoveUp = false,
  canMoveDown = false,
  children,
}) => {
  return (
    <div
      style={{ order: config.order }}
      draggable={isEditing}
      onDragStart={isEditing ? onDragStart : undefined}
      onDragOver={isEditing ? onDragOver : undefined}
      onDrop={isEditing ? onDrop : undefined}
      onDragEnd={isEditing ? onDragEnd : undefined}
      className={cn(
        SPAN_CLASSES[config.colSpan],
        'relative flex flex-col [&>*]:h-full min-w-0 transition-transform duration-200',
        isEditing &&
          'rounded-[24px] border-2 border-dashed border-[#C85A32]/50 p-1.5 bg-[#FAF6F0]/55 cursor-grab active:cursor-grabbing',
        isDragging && 'opacity-45 scale-[0.985]',
        isDragOver && 'ring-2 ring-[#C85A32] ring-offset-2 ring-offset-[#F8F0E2]'
      )}
    >
      {/* Floating corner controls visible ONLY in Edit Mode */}
      {isEditing && (
        <div className="absolute -top-3.5 inset-x-3 z-40 flex items-center justify-between gap-2 pointer-events-auto">
          {/* Drag Handle + Touch-friendly Reorder Arrows */}
          <div className="inline-flex items-center gap-1">
            <span
              title="Drag to reorder"
              className="hidden sm:inline-flex items-center gap-0.5 rounded-full bg-[#292A24] text-[#FAF6F0] px-2 py-1 text-[10px] font-medium shadow-md"
            >
              <GripVertical className="w-3.5 h-3.5" />
              Move
            </span>
            {(onMoveUp || onMoveDown) && (
              <div className="inline-flex items-center rounded-full bg-[#292A24] text-[#FAF6F0] p-0.5 shadow-md">
                <button
                  type="button"
                  disabled={!canMoveUp}
                  onClick={(e) => {
                    e.stopPropagation();
                    onMoveUp?.();
                  }}
                  aria-label="Move widget earlier"
                  className="p-1 rounded-full hover:bg-white/15 disabled:opacity-30"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!canMoveDown}
                  onClick={(e) => {
                    e.stopPropagation();
                    onMoveDown?.();
                  }}
                  aria-label="Move widget later"
                  className="p-1 rounded-full hover:bg-white/15 disabled:opacity-30"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Width Toggle: 1× | 2× | Full */}
          <div className="inline-flex items-center rounded-full bg-[#FFFDF9] border border-[#E6DDD0] p-0.5 shadow-md">
            {([
              [1, '1×'],
              [2, '2×'],
              [3, 'Full'],
            ] as const).map(([span, label]) => (
              <button
                key={span}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onResize(span);
                }}
                className={cn(
                  'px-2 py-0.5 rounded-full text-[10px] font-semibold transition-colors',
                  config.colSpan === span
                    ? 'bg-[#C85A32] text-white'
                    : 'text-[#5E594D] hover:text-[#292A24]'
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Hide Widget Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onHide();
            }}
            title="Hide widget"
            aria-label="Hide widget"
            className="w-6 h-6 rounded-full bg-[#FFFDF9] border border-[#E6DDD0] text-[#5E594D] hover:bg-[#C85A32] hover:text-white hover:border-[#C85A32] flex items-center justify-center shadow-md transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Disable interactive inner clicks while dragging/reordering */}
      <div className={cn('flex-1 flex flex-col [&>*]:flex-1 min-w-0', isEditing && 'pointer-events-none select-none')}>
        {children}
      </div>
    </div>
  );
};
