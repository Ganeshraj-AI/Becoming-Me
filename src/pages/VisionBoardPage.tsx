import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  MousePointer2,
  Hand,
  Pencil,
  MoveUpRight,
  StickyNote,
  Type,
  ImagePlus,
  Sticker,
  Eraser,
  Undo2,
  Redo2,
  Minus,
  Plus,
  Maximize2,
  Minimize2,
  Download,
  Copy,
  Trash2,
  ArrowUpToLine,
  ArrowDownToLine,
  Maximize,
  Sparkles,
  RotateCw,
  Edit3,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Link2,
  Upload,
  ArrowLeft,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { PageHeroBanner } from '../components/ui/PageHeroBanner';
import { STICKER_DEFS, VisionStickerSvg, type StickerId } from '../components/vision/VisionStickers';
import { compressImageToDataUrl } from '../utils/journalHelpers';
import { uid } from '../utils/format';
import type { VisionItem } from '../types';
import { cn } from '../utils/cn';

type CanvasTool = 'select' | 'hand' | 'pen' | 'arrow' | 'eraser';
type ArrowStyle = 'straight' | 'curved' | 'curly';

function computeArrowPath(
  points: { x: number; y: number }[],
  style: ArrowStyle = 'curved'
): { d: string; tipAngle: number; tip: { x: number; y: number }; ctrl: { x: number; y: number } } {
  const p1 = points[0];
  const p2 = points[1];
  const mx = (p1.x + p2.x) / 2;
  const my = (p1.y + p2.y) / 2;
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / dist;
  const ny = dx / dist;

  if (style === 'straight') {
    return {
      d: `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y}`,
      tipAngle: Math.atan2(dy, dx),
      tip: p2,
      ctrl: { x: mx, y: my },
    };
  }

  if (style === 'curly') {
    const loopR = Math.min(44, Math.max(22, dist * 0.22));
    const c1x = p1.x + dx * 0.28 + nx * loopR;
    const c1y = p1.y + dy * 0.28 + ny * loopR;
    const loopMidX = mx + nx * (loopR * 0.35);
    const loopMidY = my + ny * (loopR * 0.35);
    const c2x = p1.x + dx * 0.62 - nx * (loopR * 1.15);
    const c2y = p1.y + dy * 0.62 - ny * (loopR * 1.15);
    const c3x = p1.x + dx * 0.8 + nx * (loopR * 0.55);
    const c3y = p1.y + dy * 0.8 + ny * (loopR * 0.55);
    return {
      d: `M ${p1.x} ${p1.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${loopMidX} ${loopMidY} S ${c3x} ${c3y}, ${p2.x} ${p2.y}`,
      tipAngle: Math.atan2(p2.y - c3y, p2.x - c3x),
      tip: p2,
      ctrl: { x: loopMidX, y: loopMidY },
    };
  }

  // Curved quadratic arc (uses points[2] custom bend handle if present)
  const ctrl = points[2] || {
    x: Math.round(mx + nx * Math.min(72, dist * 0.28)),
    y: Math.round(my + ny * Math.min(72, dist * 0.28)),
  };
  return {
    d: `M ${p1.x} ${p1.y} Q ${ctrl.x} ${ctrl.y} ${p2.x} ${p2.y}`,
    tipAngle: Math.atan2(p2.y - ctrl.y, p2.x - ctrl.x),
    tip: p2,
    ctrl,
  };
}

const EARTH_INKS = [
  { hex: '#292A24', name: 'Charcoal' },
  { hex: '#C94F32', name: 'Terracotta' },
  { hex: '#54745A', name: 'Sage' },
  { hex: '#C89332', name: 'Warm Gold' },
];

const STROKE_WIDTHS = [2, 3.5, 6];

interface MemoItemProps {
  item: VisionItem;
  isSelected: boolean;
  isEditing: boolean;
  isExporting: boolean;
  presentMode: boolean;
  effectiveTool: CanvasTool;
  registerEl: (id: string, el: HTMLDivElement | null) => void;
  onStartMove: (e: React.PointerEvent, item: VisionItem) => void;
  onStartResize: (e: React.PointerEvent, item: VisionItem) => void;
  onStartRotate: (e: React.PointerEvent, item: VisionItem) => void;
  onStartBend: (e: React.PointerEvent, item: VisionItem) => void;
  onEnterEdit: (id: string) => void;
  onExitEdit: () => void;
  onCommitField: (id: string, patch: Partial<VisionItem>) => void;
  onDuplicate: () => void;
  onDelete: (id: string) => void;
  onBringFront: () => void;
  onSendBack: () => void;
}

const MemoVisionItem = React.memo<MemoItemProps>(
  ({
    item,
    isSelected,
    isEditing,
    isExporting,
    presentMode,
    effectiveTool,
    registerEl,
    onStartMove,
    onStartResize,
    onStartRotate,
    onStartBend,
    onEnterEdit,
    onExitEdit,
    onCommitField,
    onDuplicate,
    onDelete,
    onBringFront,
    onSendBack,
  }) => {
    const canEditText =
      item.type === 'note' ||
      item.type === 'affirmation' ||
      item.type === 'text' ||
      item.type === 'center' ||
      item.type === 'image';

    return (
      <div
        ref={(el) => registerEl(item.id, el)}
        onPointerDown={(e) => onStartMove(e, item)}
        onDoubleClick={(e) => {
          if (presentMode || !canEditText) return;
          e.stopPropagation();
          onEnterEdit(item.id);
        }}
        style={{
          left: 0,
          top: 0,
          width: item.width,
          height: item.height,
          transform: `translate3d(${item.x}px, ${item.y}px, 0) rotate(${item.rotation || 0}deg)`,
          zIndex: item.zIndex || 1,
        }}
        className={cn(
          'absolute group select-none',
          effectiveTool === 'select' && !presentMode && !isEditing && 'cursor-grab active:cursor-grabbing',
          effectiveTool === 'eraser' && 'cursor-pointer hover:opacity-60'
        )}
      >
        {/* Selection Bounding Box, Handles & Floating Pill Menu */}
        {isSelected && !isExporting && !presentMode && (
          <>
            <div className="pointer-events-none absolute -inset-1.5 rounded-lg border border-dashed border-[#5C7B8E]" />

            {/* Rotation Dot */}
            <button
              type="button"
              data-handle
              onPointerDown={(e) => onStartRotate(e, item)}
              title="Drag to rotate"
              className="absolute -top-7 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-white border border-[#5C7B8E] shadow-xs flex items-center justify-center cursor-grab text-[#5C7B8E]"
            >
              <RotateCw className="w-2.5 h-2.5" />
            </button>

            {/* Bottom-Right Resize Handle */}
            {item.type !== 'arrow' && (
              <div
                data-handle
                onPointerDown={(e) => onStartResize(e, item)}
                title="Drag to resize"
                className="absolute -bottom-2 -right-2 w-3.5 h-3.5 rounded-full bg-white border-2 border-[#5C7B8E] cursor-nwse-resize"
              />
            )}

            {/* Draggable Midpoint Bend Handle for Curved Arrows */}
            {item.type === 'arrow' &&
              (item.arrowStyle || 'curved') === 'curved' &&
              item.points &&
              item.points.length >= 2 &&
              (() => {
                const { ctrl } = computeArrowPath(item.points, 'curved');
                return (
                  <button
                    type="button"
                    data-handle
                    onPointerDown={(e) => onStartBend(e, item)}
                    title="Drag to bend arrow"
                    style={{ left: ctrl.x, top: ctrl.y }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-[#C94F32] border-2 border-white shadow-sm cursor-move z-50"
                  />
                );
              })()}

            {/* Floating Action Pill Menu */}
            <div
              data-canvas-ui
              className="absolute -bottom-11 left-1/2 -translate-x-1/2 flex items-center gap-0.5 rounded-full bg-[#FBF5EA] border border-[#292A24]/15 shadow-lg px-1.5 py-1 text-[10.5px] font-medium text-[#292A24] whitespace-nowrap z-50"
            >
              {item.type === 'arrow' && (
                <>
                  {(['straight', 'curved', 'curly'] as ArrowStyle[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => onCommitField(item.id, { arrowStyle: st })}
                      className={cn(
                        'px-2 py-0.5 rounded-full capitalize',
                        (item.arrowStyle || 'curved') === st
                          ? 'bg-[#292A24] text-[#F8F0E2]'
                          : 'hover:bg-[#EFE0C9]'
                      )}
                    >
                      {st}
                    </button>
                  ))}
                  <span className="h-3.5 w-[1px] bg-[#292A24]/12 mx-0.5" />
                </>
              )}
              {(item.type === 'note' || item.type === 'affirmation') && (
                <>
                  {([
                    ['left', AlignLeft],
                    ['center', AlignCenter],
                    ['right', AlignRight],
                  ] as const).map(([al, Icon]) => (
                    <button
                      key={al}
                      type="button"
                      title={`Align ${al}`}
                      onClick={() => onCommitField(item.id, { textAlign: al })}
                      className={cn(
                        'p-1 rounded-full',
                        (item.textAlign || 'left') === al ? 'bg-[#EFE0C9]' : 'hover:bg-[#EFE0C9]/60'
                      )}
                    >
                      <Icon className="w-2.5 h-2.5" />
                    </button>
                  ))}
                  <span className="h-3.5 w-[1px] bg-[#292A24]/12 mx-0.5" />
                </>
              )}
              {canEditText && (
                <button
                  type="button"
                  onClick={() => (isEditing ? onExitEdit() : onEnterEdit(item.id))}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full hover:bg-[#EFE0C9]"
                >
                  <Edit3 className="w-2.5 h-2.5" /> {isEditing ? 'Done' : 'Edit'}
                </button>
              )}
              <button
                type="button"
                onClick={onDuplicate}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full hover:bg-[#EFE0C9]"
              >
                <Copy className="w-2.5 h-2.5" /> Duplicate
              </button>
              <button
                type="button"
                onClick={() => onDelete(item.id)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[#C94F32] hover:bg-[#C94F32]/10"
              >
                <Trash2 className="w-2.5 h-2.5" /> Delete
              </button>
              <button
                type="button"
                onClick={onBringFront}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full hover:bg-[#EFE0C9]"
              >
                <ArrowUpToLine className="w-2.5 h-2.5" /> Front
              </button>
              <button
                type="button"
                onClick={onSendBack}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full hover:bg-[#EFE0C9]"
              >
                <ArrowDownToLine className="w-2.5 h-2.5" /> Back
              </button>
            </div>
          </>
        )}

        {/* Freehand Path */}
        {item.type === 'path' && item.points && (
          <svg className="w-full h-full overflow-visible pointer-events-none">
            <path
              d={item.points
                .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
                .join(' ')}
              fill="none"
              stroke={item.color || '#292A24'}
              strokeWidth={item.strokeWidth || 2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}

        {/* Arrow Connector (Straight | Curved | Curly SVG Path) */}
        {item.type === 'arrow' &&
          item.points &&
          item.points.length >= 2 &&
          (() => {
            const { d, tipAngle, tip } = computeArrowPath(item.points, item.arrowStyle || 'curved');
            const head = 12;
            const ax1 = tip.x - head * Math.cos(tipAngle - Math.PI / 6);
            const ay1 = tip.y - head * Math.sin(tipAngle - Math.PI / 6);
            const ax2 = tip.x - head * Math.cos(tipAngle + Math.PI / 6);
            const ay2 = tip.y - head * Math.sin(tipAngle + Math.PI / 6);
            return (
              <svg className="w-full h-full overflow-visible pointer-events-none">
                <path
                  d={d}
                  fill="none"
                  stroke={item.color || '#292A24'}
                  strokeWidth={item.strokeWidth || 2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={`M ${ax1} ${ay1} L ${tip.x} ${tip.y} L ${ax2} ${ay2}`}
                  fill="none"
                  stroke={item.color || '#292A24'}
                  strokeWidth={item.strokeWidth || 2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            );
          })()}

        {/* Sticker */}
        {item.type === 'sticker' && (
          <VisionStickerSvg
            stickerId={item.stickerId || 'botanical'}
            color={item.color || '#54745A'}
            className="w-full h-full pointer-events-none"
          />
        )}

        {/* Central Anchor Card */}
        {item.type === 'center' && (
          <div className="relative w-full h-full flex flex-col items-center justify-center rounded-2xl bg-[#FBF5EA] border border-[#292A24]/15 shadow-[0_8px_22px_rgba(41,42,36,0.08)] p-5 text-center">
            <div className="pointer-events-none absolute -inset-4 rounded-[50%] border border-dashed border-[#292A24]/22" />
            {isEditing ? (
              <>
                <input
                  type="text"
                  autoFocus
                  value={item.caption || '2027 Word:'}
                  onChange={(e) => onCommitField(item.id, { caption: e.target.value })}
                  onKeyDown={(e) => e.key === 'Escape' && onExitEdit()}
                  className="w-full bg-transparent text-center font-editorial text-lg font-semibold text-[#292A24] focus:outline-none"
                />
                <input
                  type="text"
                  value={item.content}
                  onChange={(e) => onCommitField(item.id, { content: e.target.value })}
                  onKeyDown={(e) => e.key === 'Escape' && onExitEdit()}
                  className="w-full bg-transparent text-center font-editorial text-3xl font-bold tracking-tight text-[#292A24] focus:outline-none"
                />
              </>
            ) : (
              <div className="pointer-events-none w-full">
                <p className="font-editorial text-lg font-semibold text-[#292A24] leading-snug">
                  {item.caption || '2027 Word:'}
                </p>
                <p className="font-editorial text-3xl font-bold tracking-tight text-[#292A24] leading-tight">
                  {item.content}
                  <span className="text-[#C94F32]">.</span>
                </p>
              </div>
            )}
            <svg
              viewBox="0 0 120 26"
              className="w-28 h-6 mt-2 text-[#54745A] pointer-events-none"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            >
              <path d="M12 20 Q60 2 108 20" />
              <path d="M108 20 Q60 2 12 20" />
              <path d="M36 12 Q30 4 22 8 Q28 16 36 12Z" fill="#54745A33" />
              <path d="M84 12 Q90 4 98 8 Q92 16 84 12Z" fill="#54745A33" />
            </svg>
          </div>
        )}

        {/* Sticky Note (LTR, p-4 padding, crisp caret at end, no clipping/shift!) */}
        {(item.type === 'note' || item.type === 'affirmation') && (
          <div
            dir="ltr"
            className="w-full h-full rounded-[4px] p-4 shadow-[0_8px_20px_rgba(41,42,36,0.1)] border border-[#292A24]/8 overflow-hidden"
            style={{ backgroundColor: item.color || '#F6E6A9', textAlign: item.textAlign || 'left' }}
          >
            {isEditing ? (
              <textarea
                autoFocus
                dir="ltr"
                value={item.content}
                placeholder="Write a gentle intention..."
                onFocus={(e) => {
                  const len = e.currentTarget.value.length;
                  e.currentTarget.setSelectionRange(len, len);
                }}
                onChange={(e) => onCommitField(item.id, { content: e.target.value })}
                onKeyDown={(e) => e.key === 'Escape' && onExitEdit()}
                style={{ textAlign: item.textAlign || 'left' }}
                className="w-full h-full m-0 p-0 bg-transparent border-0 resize-none font-script text-[22px] leading-[1.5] text-[#292A24] placeholder:text-[#292A24]/40 focus:outline-none block"
              />
            ) : (
              <p
                dir="ltr"
                style={{ textAlign: item.textAlign || 'left' }}
                className={cn(
                  'pointer-events-none m-0 p-0 font-script text-[22px] leading-[1.5] whitespace-pre-wrap break-words',
                  item.content ? 'text-[#292A24]' : 'text-[#292A24]/45'
                )}
              >
                {item.content || 'Write a gentle intention...'}
              </p>
            )}
          </div>
        )}

        {/* Standalone Text Block */}
        {item.type === 'text' &&
          (isEditing ? (
            <textarea
              autoFocus
              value={item.content}
              onChange={(e) => onCommitField(item.id, { content: e.target.value })}
              onKeyDown={(e) => e.key === 'Escape' && onExitEdit()}
              style={{ color: item.color || '#292A24' }}
              className={cn(
                'w-full h-full bg-transparent resize-none focus:outline-none leading-tight',
                item.font === 'display' ? 'font-editorial text-2xl font-bold' : 'font-script text-[28px]'
              )}
            />
          ) : (
            <p
              style={{ color: item.color || '#292A24' }}
              className={cn(
                'pointer-events-none leading-tight whitespace-pre-wrap break-words',
                item.font === 'display' ? 'font-editorial text-2xl font-bold' : 'font-script text-[28px]'
              )}
            >
              {item.content}
            </p>
          ))}

        {/* Polaroid Photo */}
        {item.type === 'image' && (
          <div className="relative w-full h-full bg-[#FFFEFB] p-2 pb-7 rounded-[3px] border border-[#292A24]/10 shadow-[0_10px_24px_rgba(41,42,36,0.13)] flex flex-col">
            {item.tapeStyle === 'clip' ? (
              <svg
                aria-hidden="true"
                width="18"
                height="32"
                viewBox="0 0 20 36"
                className="pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 text-[#9C968A]"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
              >
                <path d="M14 9v18a4 4 0 0 1-8 0V8a6 6 0 0 1 12 0v19" />
              </svg>
            ) : (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 w-12 h-4 bg-[#E3DAC4]/85 border border-[#C8BFA8]/50"
              />
            )}
            <img
              src={item.content}
              alt={item.caption || 'Vision photo'}
              crossOrigin="anonymous"
              draggable={false}
              className="w-full flex-1 min-h-0 object-cover rounded-[2px] pointer-events-none"
            />
            {isEditing ? (
              <input
                type="text"
                autoFocus
                value={item.caption || ''}
                onChange={(e) => onCommitField(item.id, { caption: e.target.value })}
                onKeyDown={(e) => e.key === 'Escape' && onExitEdit()}
                placeholder="caption..."
                className="mt-1.5 w-full bg-transparent text-center font-script text-[17px] text-[#3F3B32] focus:outline-none"
              />
            ) : (
              <p
                className={cn(
                  'pointer-events-none mt-1.5 text-center font-script text-[17px] leading-none min-h-[17px]',
                  item.caption
                    ? 'text-[#3F3B32]'
                    : isExporting
                    ? 'opacity-0'
                    : 'text-[#B8AFA1] opacity-0 group-hover:opacity-100 transition-opacity'
                )}
              >
                {item.caption || 'double-click to caption'}
              </p>
            )}
          </div>
        )}
      </div>
    );
  }
);
MemoVisionItem.displayName = 'MemoVisionItem';

export const VisionBoardPage: React.FC = () => {
  const {
    state,
    addVisionBoard,
    deleteVisionBoard,
    addVisionItem,
    updateVisionItem,
    deleteVisionItem,
    notify,
  } = useApp();

  const [selectedBoardId, setSelectedBoardId] = useState(state.visionBoards[0]?.id || '');
  const [boardOpen, setBoardOpen] = useState(false);
  const board = state.visionBoards.find((b) => b.id === selectedBoardId) || state.visionBoards[0];

  // Default tool MUST be 'select'
  const [tool, setTool] = useState<CanvasTool>('select');
  const [arrowStyle, setArrowStyle] = useState<ArrowStyle>('curved');
  const [activeColor, setActiveColor] = useState<string>('#292A24');
  const [strokeWidth, setStrokeWidth] = useState<number>(2.5);
  const [zoom, setZoom] = useState<number>(1);
  const [spacePressed, setSpacePressed] = useState(false);
  const [presentMode, setPresentMode] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Add Photo popover (Upload vs Paste URL)
  const [photoMenuOpen, setPhotoMenuOpen] = useState(false);
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [photoUrlError, setPhotoUrlError] = useState<string | null>(null);
  const [photoUrlBusy, setPhotoUrlBusy] = useState(false);

  // Selection & explicit text-editing state
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [stickerMenuOpen, setStickerMenuOpen] = useState(false);
  const [newBoardOpen, setNewBoardOpen] = useState(false);
  const [confirmDeleteBoard, setConfirmDeleteBoard] = useState<{ id: string; title: string; closeBoard?: boolean } | null>(null);
  const [boardTitle, setBoardTitle] = useState('');
  const [boardCategory, setBoardCategory] = useState('Lifestyle');

  // Local items state (updated ONLY on drop/add/delete/edit — NEVER on pointermove!)
  const [localItems, setLocalItems] = useState<VisionItem[]>(board?.items || []);
  const [undoStack, setUndoStack] = useState<VisionItem[][]>([]);
  const [redoStack, setRedoStack] = useState<VisionItem[][]>([]);

  useEffect(() => {
    setLocalItems(board?.items || []);
    setUndoStack([]);
    setRedoStack([]);
    setSelectedId(null);
    setEditingId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board?.id, state.visionBoards.length]);

  // Ref-based pan & DOM handles for 60fps zero-stutter interactions
  const panRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const zoomRef = useRef<number>(1);
  const localItemsRef = useRef<VisionItem[]>(localItems);
  const itemElsRef = useRef<Record<string, HTMLDivElement | null>>({});
  const canvasViewportRef = useRef<HTMLDivElement>(null);
  const worldElRef = useRef<HTMLDivElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const draftSvgPathRef = useRef<SVGPathElement | null>(null);
  const draftArrowLineRef = useRef<SVGLineElement | null>(null);
  const draftPtsRef = useRef<{ x: number; y: number }[]>([]);
  const draftArrowRef = useRef<{ x1: number; y1: number; x2: number; y2: number } | null>(null);

  useEffect(() => {
    zoomRef.current = zoom;
    if (worldElRef.current) {
      worldElRef.current.style.transform = `translate3d(${panRef.current.x}px, ${panRef.current.y}px, 0) scale(${zoom})`;
    }
    if (canvasViewportRef.current) {
      canvasViewportRef.current.style.backgroundSize = `${24 * zoom}px ${24 * zoom}px`;
    }
  }, [zoom]);

  useEffect(() => {
    localItemsRef.current = localItems;
  }, [localItems]);

  const registerEl = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) itemElsRef.current[id] = el;
    else delete itemElsRef.current[id];
  }, []);

  const interactionRef = useRef<{
    mode: 'pan' | 'move' | 'resize' | 'rotate' | 'bend' | 'pen' | 'arrow';
    itemId?: string;
    startX: number;
    startY: number;
    origPanX?: number;
    origPanY?: number;
    origX?: number;
    origY?: number;
    origW?: number;
    origH?: number;
    curX?: number;
    curY?: number;
    curW?: number;
    curH?: number;
    curRot?: number;
    centerX?: number;
    centerY?: number;
    startAngle?: number;
    origRot?: number;
    origCtrl?: { x: number; y: number };
    curCtrl?: { x: number; y: number };
  } | null>(null);

  const effectiveTool: CanvasTool = spacePressed ? 'hand' : tool;

  const pushUndo = useCallback((snapshot: VisionItem[]) => {
    setUndoStack((prev) => [...prev.slice(-19), snapshot]);
    setRedoStack([]);
  }, []);

  const handleDeleteItem = useCallback(
    (itemId: string) => {
      if (!board) return;
      pushUndo(localItemsRef.current);
      setLocalItems((prev) => prev.filter((it) => it.id !== itemId));
      deleteVisionItem(board.id, itemId);
      setSelectedId((prev) => (prev === itemId ? null : prev));
      setEditingId((prev) => (prev === itemId ? null : prev));
    },
    [board, deleteVisionItem, pushUndo]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const targetTag = (e.target as HTMLElement)?.tagName;
      const inInput = targetTag === 'INPUT' || targetTag === 'TEXTAREA';
      if (e.key === 'Escape') {
        if (editingId) {
          setEditingId(null);
        } else {
          setSelectedId(null);
          setPresentMode(false);
          setStickerMenuOpen(false);
        }
        return;
      }
      if (inInput || editingId) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setSpacePressed(true);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId && board) {
        e.preventDefault();
        handleDeleteItem(selectedId);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [selectedId, editingId, board, handleDeleteItem]);

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const rect = canvasViewportRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - panRef.current.x) / zoomRef.current,
      y: (clientY - rect.top - panRef.current.y) / zoomRef.current,
    };
  };

  const commitItemUpdate = useCallback(
    (itemId: string, patch: Partial<VisionItem>) => {
      if (!board) return;
      setLocalItems((prev) => prev.map((it) => (it.id === itemId ? { ...it, ...patch } : it)));
      updateVisionItem(board.id, itemId, patch);
    },
    [board, updateVisionItem]
  );

  const handleAddItemDirect = useCallback(
    (item: Omit<VisionItem, 'id'>) => {
      if (!board) return;
      pushUndo(localItemsRef.current);
      const maxZ = localItemsRef.current.reduce((m, it) => Math.max(m, it.zIndex || 1), 1);
      const withZ: Omit<VisionItem, 'id'> = { ...item, zIndex: maxZ + 1 };
      const optimistic: VisionItem = { ...withZ, id: uid() };
      setLocalItems((prev) => [...prev, optimistic]);
      addVisionItem(board.id, withZ);
      setSelectedId(optimistic.id);
    },
    [board, addVisionItem, pushUndo]
  );

  const handleDuplicateSelected = useCallback(() => {
    if (!selectedId || !board) return;
    const orig = localItemsRef.current.find((it) => it.id === selectedId);
    if (!orig) return;
    const { id: _ignore, ...rest } = orig;
    handleAddItemDirect({ ...rest, x: orig.x + 28, y: orig.y + 28 });
  }, [selectedId, board, handleAddItemDirect]);

  const handleBringFront = useCallback(() => {
    if (!selectedId) return;
    const maxZ = localItemsRef.current.reduce((m, it) => Math.max(m, it.zIndex || 1), 1);
    commitItemUpdate(selectedId, { zIndex: maxZ + 1 });
  }, [selectedId, commitItemUpdate]);

  const handleSendBack = useCallback(() => {
    if (!selectedId) return;
    const minZ = localItemsRef.current.reduce((m, it) => Math.min(m, it.zIndex || 1), 1);
    commitItemUpdate(selectedId, { zIndex: Math.max(0, minZ - 1) });
  }, [selectedId, commitItemUpdate]);

  const handleUndo = () => {
    if (undoStack.length === 0 || !board) return;
    const previous = undoStack[undoStack.length - 1];
    setRedoStack((prev) => [...prev, localItems]);
    setUndoStack((prev) => prev.slice(0, -1));
    setLocalItems(previous);
    const prevIds = new Set(previous.map((p) => p.id));
    localItems.forEach((it) => {
      if (!prevIds.has(it.id)) deleteVisionItem(board.id, it.id);
    });
    previous.forEach((it) => updateVisionItem(board.id, it.id, it));
  };

  const handleRedo = () => {
    if (redoStack.length === 0 || !board) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((prev) => [...prev, localItems]);
    setRedoStack((prev) => prev.slice(0, -1));
    setLocalItems(next);
    next.forEach((it) => {
      if (localItems.some((l) => l.id === it.id)) {
        updateVisionItem(board.id, it.id, it);
      } else {
        const { id: _ignore, ...rest } = it;
        addVisionItem(board.id, rest);
      }
    });
  };

  const handleFitToScreen = () => {
    panRef.current = { x: 0, y: 0 };
    setZoom(1);
    if (worldElRef.current) {
      worldElRef.current.style.transform = 'translate3d(0px, 0px, 0) scale(1)';
    }
    if (canvasViewportRef.current) {
      canvasViewportRef.current.style.backgroundPosition = '0px 0px';
    }
  };

  // Smooth zoom via mouse wheel
  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.08 : 0.08;
      setZoom((z) => Math.max(0.4, Math.min(2.2, Math.round((z + delta) * 100) / 100)));
    }
  };

  // Element interaction starters (zero React re-renders during drag!)
  const onStartMove = useCallback(
    (e: React.PointerEvent, item: VisionItem) => {
      if (presentMode || editingId === item.id) return;
      if ((e.target as HTMLElement).closest('[data-handle],[data-canvas-ui]')) return;
      e.stopPropagation();

      if (effectiveTool === 'eraser') {
        handleDeleteItem(item.id);
        return;
      }
      if (effectiveTool === 'pen' || effectiveTool === 'arrow' || effectiveTool === 'hand') {
        return;
      }
      setEditingId(null);
      setSelectedId(item.id);
      const el = itemElsRef.current[item.id];
      if (el) el.style.willChange = 'transform';
      interactionRef.current = {
        mode: 'move',
        itemId: item.id,
        startX: e.clientX,
        startY: e.clientY,
        origX: item.x,
        origY: item.y,
        curX: item.x,
        curY: item.y,
        origRot: item.rotation || 0,
      };
    },
    [presentMode, editingId, effectiveTool, handleDeleteItem]
  );

  const onStartResize = useCallback((e: React.PointerEvent, item: VisionItem) => {
    e.stopPropagation();
    e.preventDefault();
    const el = itemElsRef.current[item.id];
    if (el) el.style.willChange = 'width, height';
    interactionRef.current = {
      mode: 'resize',
      itemId: item.id,
      startX: e.clientX,
      startY: e.clientY,
      origW: item.width,
      origH: item.height,
      curW: item.width,
      curH: item.height,
    };
  }, []);

  const onStartRotate = useCallback((e: React.PointerEvent, item: VisionItem) => {
    e.stopPropagation();
    e.preventDefault();
    const el = itemElsRef.current[item.id];
    if (!el) return;
    el.style.willChange = 'transform';
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    interactionRef.current = {
      mode: 'rotate',
      itemId: item.id,
      startX: e.clientX,
      startY: e.clientY,
      centerX: cx,
      centerY: cy,
      startAngle: Math.atan2(e.clientY - cy, e.clientX - cx),
      origRot: item.rotation || 0,
      curRot: item.rotation || 0,
      origX: item.x,
      origY: item.y,
    };
  }, []);

  const onStartBend = useCallback((e: React.PointerEvent, item: VisionItem) => {
    e.stopPropagation();
    e.preventDefault();
    if (!item.points || item.points.length < 2) return;
    const { ctrl } = computeArrowPath(item.points, 'curved');
    interactionRef.current = {
      mode: 'bend',
      itemId: item.id,
      startX: e.clientX,
      startY: e.clientY,
      origCtrl: ctrl,
      curCtrl: ctrl,
    };
  }, []);

  // Viewport pointer down (pan / pen / arrow / deselect)
  const handleViewportPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('[data-canvas-ui]')) return;
    if (effectiveTool === 'hand') {
      if (worldElRef.current) worldElRef.current.style.willChange = 'transform';
      interactionRef.current = {
        mode: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        origPanX: panRef.current.x,
        origPanY: panRef.current.y,
      };
      return;
    }
    const pt = toCanvasCoords(e.clientX, e.clientY);
    if (effectiveTool === 'pen') {
      draftPtsRef.current = [pt];
      if (draftSvgPathRef.current) {
        draftSvgPathRef.current.setAttribute('d', `M ${pt.x} ${pt.y}`);
        draftSvgPathRef.current.setAttribute('stroke', activeColor);
        draftSvgPathRef.current.setAttribute('stroke-width', String(strokeWidth));
      }
      interactionRef.current = { mode: 'pen', startX: e.clientX, startY: e.clientY };
      return;
    }
    if (effectiveTool === 'arrow') {
      draftArrowRef.current = { x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y };
      if (draftArrowLineRef.current) {
        draftArrowLineRef.current.setAttribute('x1', String(pt.x));
        draftArrowLineRef.current.setAttribute('y1', String(pt.y));
        draftArrowLineRef.current.setAttribute('x2', String(pt.x));
        draftArrowLineRef.current.setAttribute('y2', String(pt.y));
        draftArrowLineRef.current.setAttribute('stroke', activeColor);
        draftArrowLineRef.current.setAttribute('stroke-width', String(strokeWidth));
      }
      interactionRef.current = { mode: 'arrow', startX: e.clientX, startY: e.clientY };
      return;
    }
    setEditingId(null);
    setSelectedId(null);
    setStickerMenuOpen(false);
  };

  // Pure DOM-ref pointermove — 60fps with ZERO React re-renders!
  const handleViewportPointerMove = (e: React.PointerEvent) => {
    const inter = interactionRef.current;
    if (!inter) return;

    if (inter.mode === 'pan') {
      const nx = (inter.origPanX ?? 0) + (e.clientX - inter.startX);
      const ny = (inter.origPanY ?? 0) + (e.clientY - inter.startY);
      panRef.current = { x: nx, y: ny };
      if (worldElRef.current) {
        worldElRef.current.style.transform = `translate3d(${nx}px, ${ny}px, 0) scale(${zoomRef.current})`;
      }
      if (canvasViewportRef.current) {
        canvasViewportRef.current.style.backgroundPosition = `${nx}px ${ny}px`;
      }
    } else if (inter.mode === 'move' && inter.itemId) {
      const dx = (e.clientX - inter.startX) / zoomRef.current;
      const dy = (e.clientY - inter.startY) / zoomRef.current;
      const nx = Math.round((inter.origX ?? 0) + dx);
      const ny = Math.round((inter.origY ?? 0) + dy);
      inter.curX = nx;
      inter.curY = ny;
      const el = itemElsRef.current[inter.itemId];
      if (el) {
        el.style.transform = `translate3d(${nx}px, ${ny}px, 0) rotate(${inter.origRot ?? 0}deg)`;
      }
    } else if (inter.mode === 'resize' && inter.itemId) {
      const dx = (e.clientX - inter.startX) / zoomRef.current;
      const dy = (e.clientY - inter.startY) / zoomRef.current;
      const nw = Math.max(48, Math.round((inter.origW ?? 140) + dx));
      const nh = Math.max(36, Math.round((inter.origH ?? 100) + dy));
      inter.curW = nw;
      inter.curH = nh;
      const el = itemElsRef.current[inter.itemId];
      if (el) {
        el.style.width = `${nw}px`;
        el.style.height = `${nh}px`;
      }
    } else if (inter.mode === 'rotate' && inter.itemId) {
      const angle = Math.atan2(e.clientY - (inter.centerY ?? 0), e.clientX - (inter.centerX ?? 0));
      const deg = ((angle - (inter.startAngle ?? 0)) * 180) / Math.PI;
      const nr = Math.round((inter.origRot ?? 0) + deg);
      inter.curRot = nr;
      const el = itemElsRef.current[inter.itemId];
      if (el) {
        el.style.transform = `translate3d(${inter.origX ?? 0}px, ${inter.origY ?? 0}px, 0) rotate(${nr}deg)`;
      }
    } else if (inter.mode === 'bend' && inter.itemId && inter.origCtrl) {
      const dx = (e.clientX - inter.startX) / zoomRef.current;
      const dy = (e.clientY - inter.startY) / zoomRef.current;
      const nextCtrl = { x: Math.round(inter.origCtrl.x + dx), y: Math.round(inter.origCtrl.y + dy) };
      inter.curCtrl = nextCtrl;
      setLocalItems((prev) =>
        prev.map((it) =>
          it.id === inter.itemId && it.points && it.points.length >= 2
            ? { ...it, points: [it.points[0], it.points[1], nextCtrl] }
            : it
        )
      );
    } else if (inter.mode === 'pen') {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      draftPtsRef.current.push(pt);
      if (draftSvgPathRef.current) {
        const d = draftPtsRef.current.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
        draftSvgPathRef.current.setAttribute('d', d);
      }
    } else if (inter.mode === 'arrow' && draftArrowRef.current) {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      draftArrowRef.current.x2 = pt.x;
      draftArrowRef.current.y2 = pt.y;
      if (draftArrowLineRef.current) {
        draftArrowLineRef.current.setAttribute('x2', String(pt.x));
        draftArrowLineRef.current.setAttribute('y2', String(pt.y));
      }
    }
  };

  // Commit final coordinates once on pointerup!
  const handleViewportPointerUp = () => {
    const inter = interactionRef.current;
    interactionRef.current = null;
    if (!inter) return;

    if (inter.mode === 'pan' && worldElRef.current) {
      worldElRef.current.style.willChange = 'auto';
    } else if (inter.mode === 'move' && inter.itemId) {
      const el = itemElsRef.current[inter.itemId];
      if (el) el.style.willChange = 'auto';
      if (inter.curX !== inter.origX || inter.curY !== inter.origY) {
        pushUndo(localItemsRef.current);
        commitItemUpdate(inter.itemId, { x: inter.curX ?? inter.origX, y: inter.curY ?? inter.origY });
      }
    } else if (inter.mode === 'resize' && inter.itemId) {
      const el = itemElsRef.current[inter.itemId];
      if (el) el.style.willChange = 'auto';
      if (inter.curW !== inter.origW || inter.curH !== inter.origH) {
        pushUndo(localItemsRef.current);
        commitItemUpdate(inter.itemId, { width: inter.curW ?? inter.origW, height: inter.curH ?? inter.origH });
      }
    } else if (inter.mode === 'rotate' && inter.itemId) {
      const el = itemElsRef.current[inter.itemId];
      if (el) el.style.willChange = 'auto';
      if (inter.curRot !== inter.origRot) {
        pushUndo(localItemsRef.current);
        commitItemUpdate(inter.itemId, { rotation: inter.curRot ?? inter.origRot });
      }
    } else if (inter.mode === 'bend' && inter.itemId && inter.curCtrl) {
      const item = localItemsRef.current.find((it) => it.id === inter.itemId);
      if (item && item.points && item.points.length >= 2) {
        commitItemUpdate(inter.itemId, { points: [item.points[0], item.points[1], inter.curCtrl] });
      }
    } else if (inter.mode === 'pen' && board) {
      const pts = draftPtsRef.current;
      draftPtsRef.current = [];
      if (draftSvgPathRef.current) draftSvgPathRef.current.setAttribute('d', '');
      if (pts.length > 1) {
        const xs = pts.map((p) => p.x);
        const ys = pts.map((p) => p.y);
        const minX = Math.min(...xs);
        const minY = Math.min(...ys);
        const maxX = Math.max(...xs);
        const maxY = Math.max(...ys);
        handleAddItemDirect({
          type: 'path',
          content: '',
          category: board.category,
          x: minX,
          y: minY,
          width: Math.max(12, maxX - minX),
          height: Math.max(12, maxY - minY),
          color: activeColor,
          strokeWidth,
          points: pts.map((p) => ({ x: Math.round(p.x - minX), y: Math.round(p.y - minY) })),
        });
      }
    } else if (inter.mode === 'arrow' && board && draftArrowRef.current) {
      const arr = draftArrowRef.current;
      draftArrowRef.current = null;
      if (draftArrowLineRef.current) {
        draftArrowLineRef.current.setAttribute('x1', '0');
        draftArrowLineRef.current.setAttribute('y1', '0');
        draftArrowLineRef.current.setAttribute('x2', '0');
        draftArrowLineRef.current.setAttribute('y2', '0');
      }
      if (Math.hypot(arr.x2 - arr.x1, arr.y2 - arr.y1) > 18) {
        const minX = Math.min(arr.x1, arr.x2);
        const minY = Math.min(arr.y1, arr.y2);
        const maxX = Math.max(arr.x1, arr.x2);
        const maxY = Math.max(arr.y1, arr.y2);
        const p1 = { x: Math.round(arr.x1 - minX + 10), y: Math.round(arr.y1 - minY + 10) };
        const p2 = { x: Math.round(arr.x2 - minX + 10), y: Math.round(arr.y2 - minY + 10) };
        handleAddItemDirect({
          type: 'arrow',
          content: '',
          arrowStyle,
          category: board.category,
          x: minX - 10,
          y: minY - 10,
          width: Math.max(24, maxX - minX + 20),
          height: Math.max(24, maxY - minY + 20),
          color: activeColor,
          strokeWidth,
          points: [p1, p2],
        });
      }
    }
  };

  // Element creation shortcuts
  const addStickyNote = (tint: string = '#F6E6A9') => {
    handleAddItemDirect({
      type: 'note',
      content: '',
      textAlign: 'left',
      category: board?.category || 'Lifestyle',
      x: Math.round(240 - panRef.current.x / zoomRef.current),
      y: Math.round(130 - panRef.current.y / zoomRef.current),
      width: 220,
      height: 165,
      color: tint,
      rotation: Math.round((Math.random() - 0.5) * 4),
      font: 'script',
    });
    setTool('select');
  };

  const addTextBlock = (font: 'display' | 'script' = 'script') => {
    handleAddItemDirect({
      type: 'text',
      content: font === 'display' ? 'Intentional 2027.' : 'quietly blooming',
      category: board?.category || 'Lifestyle',
      x: Math.round(280 - panRef.current.x / zoomRef.current),
      y: Math.round(160 - panRef.current.y / zoomRef.current),
      width: 220,
      height: 60,
      color: activeColor,
      rotation: 0,
      font,
    });
    setTool('select');
  };

  const addCenterCard = () => {
    handleAddItemDirect({
      type: 'center',
      content: 'INTENTION',
      caption: '2027 Word:',
      category: board?.category || 'Lifestyle',
      x: Math.round(340 - panRef.current.x / zoomRef.current),
      y: Math.round(170 - panRef.current.y / zoomRef.current),
      width: 290,
      height: 185,
      color: '#FBF5EA',
      rotation: 0,
    });
    setTool('select');
  };

  const addSticker = (id: StickerId) => {
    const def = STICKER_DEFS.find((s) => s.id === id) || STICKER_DEFS[0];
    handleAddItemDirect({
      type: 'sticker',
      content: def.label,
      stickerId: def.id,
      category: board?.category || 'Lifestyle',
      x: Math.round(300 - panRef.current.x / zoomRef.current),
      y: Math.round(160 - panRef.current.y / zoomRef.current),
      width: def.defaultW,
      height: def.defaultH,
      color: activeColor === '#292A24' ? '#54745A' : activeColor,
      rotation: Math.round((Math.random() - 0.5) * 8),
    });
    setStickerMenuOpen(false);
    setTool('select');
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !board) return;
    e.target.value = '';
    const dataUrl = await compressImageToDataUrl(file, 640, 0.8);
    if (!dataUrl) {
      notify('Could not load photo', 'Please try a JPG or PNG image.', 'error');
      return;
    }
    handleAddItemDirect({
      type: 'image',
      content: dataUrl,
      caption: '',
      category: board.category,
      x: Math.round(180 - panRef.current.x / zoomRef.current),
      y: Math.round(120 - panRef.current.y / zoomRef.current),
      width: 210,
      height: 230,
      color: '#FFFEFB',
      rotation: Math.round((Math.random() - 0.5) * 6),
      tapeStyle: localItemsRef.current.length % 2 === 0 ? 'tape' : 'clip',
    });
    setPhotoMenuOpen(false);
    setTool('select');
  };

  const handleAddPhotoUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!board) return;
    const raw = photoUrlInput.trim();
    if (!/^https?:\/\//i.test(raw)) {
      setPhotoUrlError('Please paste a valid image address (http:// or https://).');
      return;
    }
    setPhotoUrlError(null);
    setPhotoUrlBusy(true);
    try {
      await new Promise<void>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Image failed to load'));
        img.src = raw;
      });
      handleAddItemDirect({
        type: 'image',
        content: raw,
        caption: '',
        category: board.category,
        x: Math.round(200 - panRef.current.x / zoomRef.current),
        y: Math.round(140 - panRef.current.y / zoomRef.current),
        width: 210,
        height: 230,
        color: '#FFFEFB',
        rotation: Math.round((Math.random() - 0.5) * 6),
        tapeStyle: localItemsRef.current.length % 2 === 0 ? 'tape' : 'clip',
      });
      setPhotoUrlInput('');
      setPhotoMenuOpen(false);
      setTool('select');
    } catch {
      setPhotoUrlError('Could not load that image address. Use Copy image address on a direct .jpg, .png, or .webp image.');
    } finally {
      setPhotoUrlBusy(false);
    }
  };

  // 100% WYSIWYG PNG Export via html-to-image (with CORS error handling & guaranteed browser download)
  const handleExportPng = async () => {
    if (!board || localItems.length === 0 || !worldElRef.current) {
      notify('Nothing to export', 'Add at least one element to your board first.', 'info');
      return;
    }
    const pad = 64;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const item of localItems) {
      const cx = item.x + item.width / 2;
      const cy = item.y + item.height / 2;
      const rad = ((item.rotation || 0) * Math.PI) / 180;
      const cos = Math.abs(Math.cos(rad));
      const sin = Math.abs(Math.sin(rad));
      const rotW = item.width * cos + item.height * sin;
      const rotH = item.width * sin + item.height * cos;
      const extraPad = item.type === 'arrow' ? 48 : 0;
      minX = Math.min(minX, cx - rotW / 2 - extraPad);
      minY = Math.min(minY, cy - rotH / 2 - extraPad);
      maxX = Math.max(maxX, cx + rotW / 2 + extraPad);
      maxY = Math.max(maxY, cy + rotH / 2 + extraPad);
    }
    minX -= pad;
    minY -= pad;
    maxX += pad;
    maxY += pad;
    const width = Math.max(600, Math.round(maxX - minX));
    const height = Math.max(400, Math.round(maxY - minY));

    const prevSelected = selectedId;
    const prevEditing = editingId;
    const prevTransform = worldElRef.current.style.transform;
    const prevWidth = worldElRef.current.style.width;
    const prevHeight = worldElRef.current.style.height;
    const prevBg = worldElRef.current.style.backgroundColor;
    const prevBgImg = worldElRef.current.style.backgroundImage;
    const prevBgSize = worldElRef.current.style.backgroundSize;

    setSelectedId(null);
    setEditingId(null);
    setIsExporting(true);

    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    try {
      worldElRef.current.style.transform = `translate3d(${-minX}px, ${-minY}px, 0) scale(1)`;
      worldElRef.current.style.width = `${width}px`;
      worldElRef.current.style.height = `${height}px`;
      worldElRef.current.style.backgroundColor = '#F4EFE6';
      worldElRef.current.style.backgroundImage = 'radial-gradient(rgba(41, 42, 36, 0.14) 1px, transparent 1px)';
      worldElRef.current.style.backgroundSize = '24px 24px';

      const dataUrl = await toPng(worldElRef.current, {
        width,
        height,
        pixelRatio: 2,
        skipAutoScale: true,
        backgroundColor: '#F4EFE6',
        cacheBust: true,
        style: {
          transform: `translate3d(${-minX}px, ${-minY}px, 0) scale(1)`,
        },
      });

      const link = document.createElement('a');
      link.download = `${board.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-vision.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      notify('Exported!', 'Saved your vision board as a high-res PNG.');
    } catch (err) {
      console.error('Export PNG failed:', err);
      const isCors = /tainted|security|cors/i.test(String(err));
      notify(
        'Export failed',
        isCors
          ? 'A pasted external image URL blocked PNG export (CORS). Try uploading that photo instead.'
          : 'Could not capture the canvas. Please try again.',
        'error'
      );
    } finally {
      worldElRef.current.style.transform = prevTransform;
      worldElRef.current.style.width = prevWidth;
      worldElRef.current.style.height = prevHeight;
      worldElRef.current.style.backgroundColor = prevBg;
      worldElRef.current.style.backgroundImage = prevBgImg;
      worldElRef.current.style.backgroundSize = prevBgSize;
      setIsExporting(false);
      setSelectedId(prevSelected);
      setEditingId(prevEditing);
    }
  };

  const sortedItems = useMemo(
    () => [...localItems].sort((a, b) => (a.zIndex || 1) - (b.zIndex || 1)),
    [localItems]
  );

  return (
    <div
      className={cn(
        'min-h-screen flex flex-col paper-texture',
        boardOpen && board && 'fixed inset-0 z-50 bg-[#F4EFE6]'
      )}
    >
      {/* Landing View: Hero Banner + Clean Board Name List */}
      {(!boardOpen || !board) && (
        <div className="p-5 sm:p-8 lg:p-10 space-y-6 flex-1">
          <PageHeroBanner
            eyebrow="Visual Manifestation Canvas"
            title="Vision Board"
            scriptLine="Imagine the life waiting for you."
            imageSrc="/assets/illustrations/decorative/coastal-pine.jpg"
            accentColor="#C94F32"
            actions={
              <button
                type="button"
                onClick={() => setNewBoardOpen(true)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#C94F32] text-[#FBF5EA] text-sm font-medium hover:bg-[#AE4127] shadow-sm transition-colors"
              >
                <Plus className="w-4 h-4" /> New Board
              </button>
            }
          />

          {state.visionBoards.length === 0 ? (
            <div className="editorial-panel p-12 text-center space-y-3">
              <Sparkles className="w-8 h-8 text-[#C94F32]/70 mx-auto" />
              <h2 className="font-editorial text-2xl font-semibold text-[#292A24]">
                No vision boards yet<span className="text-[#C94F32]">.</span>
              </h2>
              <p className="font-script text-[24px] text-[#5E594D]">
                Create your first board and click it to open in full screen.
              </p>
              <button
                type="button"
                onClick={() => setNewBoardOpen(true)}
                className="mt-2 inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#C94F32] text-[#FBF5EA] text-sm font-medium hover:bg-[#AE4127]"
              >
                <Plus className="w-4 h-4" /> Create your first board
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {state.visionBoards.map((vb) => (
                <article
                  key={vb.id}
                  onClick={() => {
                    setSelectedBoardId(vb.id);
                    setBoardOpen(true);
                  }}
                  className="group cursor-pointer rounded-[20px] bg-[#FBF5EA] border border-[#292A24]/12 hover:border-[#C94F32]/45 p-6 shadow-[0_3px_14px_rgba(41,42,36,0.05)] hover:shadow-[0_10px_24px_rgba(41,42,36,0.10)] hover:-translate-y-0.5 transition-all flex items-center justify-between gap-4"
                >
                  <div className="min-w-0 space-y-1.5">
                    <span className="inline-block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#C94F32]">
                      {vb.category || 'Lifestyle'}
                    </span>
                    <h2 className="font-editorial text-2xl font-bold text-[#292A24] truncate group-hover:text-[#C94F32] transition-colors">
                      {vb.title}
                    </h2>
                    <p className="text-xs text-[#6E685C]">
                      {vb.items.length} {vb.items.length === 1 ? 'element' : 'elements'} · Click to open full screen
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {state.visionBoards.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDeleteBoard({ id: vb.id, title: vb.title });
                        }}
                        title="Delete board"
                        className="p-2 rounded-full text-[#7E786B] opacity-0 group-hover:opacity-100 hover:bg-[#C94F32]/12 hover:text-[#C94F32] transition-all"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    <span className="w-9 h-9 rounded-full bg-[#EFE7D9] group-hover:bg-[#C94F32] text-[#292A24] group-hover:text-[#FBF5EA] flex items-center justify-center transition-colors">
                      <Maximize2 className="w-4 h-4" />
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Full-Screen Canvas Header */}
      {boardOpen && board && !presentMode && (
        <header className="px-5 sm:px-7 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-[#292A24]/10 bg-[#FBF5EA]/95">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                setSelectedId(null);
                setEditingId(null);
                setPresentMode(false);
                setBoardOpen(false);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border border-[#292A24]/15 bg-[#FFFEFB] text-[#292A24] hover:bg-[#EFE0C9]/70 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Boards
            </button>
            <div className="min-w-0">
              <h1 className="font-editorial text-xl sm:text-2xl font-bold text-[#292A24] leading-none truncate">
                {board.title}<span className="text-[#C94F32]">.</span>
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={addCenterCard}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border border-[#292A24]/14 bg-[#FFFEFB] text-[#5E594D] hover:text-[#292A24]"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C94F32]" /> Center Word
            </button>
            <button
              type="button"
              onClick={() => setPresentMode(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border border-[#292A24]/14 bg-[#FFFEFB] text-[#292A24] hover:bg-[#EFE0C9]/60"
            >
              <Maximize2 className="w-3.5 h-3.5" /> Present / Focus
            </button>
            <button
              type="button"
              onClick={handleExportPng}
              disabled={isExporting}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border border-[#292A24]/14 bg-[#FFFEFB] text-[#292A24] hover:bg-[#EFE0C9]/60 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" /> {isExporting ? 'Exporting...' : 'Export PNG'}
            </button>
            {state.visionBoards.length > 1 && (
              <button
                type="button"
                onClick={() => setConfirmDeleteBoard({ id: board.id, title: board.title, closeBoard: true })}
                className="px-2.5 py-1.5 rounded-full text-xs text-[#C94F32] hover:bg-[#C94F32]/10"
              >
                Delete
              </button>
            )}
          </div>
        </header>
      )}

      {/* Full-Screen Main Canvas Viewport */}
      {boardOpen && board && (
        <div
          ref={canvasViewportRef}
          onWheel={handleWheel}
          onPointerDown={handleViewportPointerDown}
          onPointerMove={handleViewportPointerMove}
          onPointerUp={handleViewportPointerUp}
          style={{
            backgroundColor: '#F4EFE6',
            backgroundImage: 'radial-gradient(rgba(41, 42, 36, 0.14) 1px, transparent 1px)',
            backgroundSize: `${24 * zoom}px ${24 * zoom}px`,
            backgroundPosition: '0px 0px',
          }}
          className={cn(
            'relative flex-1 min-h-[620px] overflow-hidden select-none touch-none',
            effectiveTool === 'select' && 'cursor-default',
            effectiveTool === 'hand' && 'cursor-grab active:cursor-grabbing',
            (effectiveTool === 'pen' || effectiveTool === 'arrow') && 'cursor-crosshair',
            effectiveTool === 'eraser' && 'cursor-pointer'
          )}
        >
          {/* Floating Toolbar (hidden during Present mode & export) */}
          {!presentMode && !isExporting && (
            <div
              data-canvas-ui
              className="absolute top-4 left-1/2 -translate-x-1/2 z-40 flex flex-wrap items-center justify-center gap-1 px-2.5 py-1.5 rounded-full bg-[#FBF5EA]/95 border border-[#292A24]/14 shadow-[0_8px_24px_rgba(41,42,36,0.09)] max-w-[96%]"
            >
              {([
                ['select', MousePointer2, 'Select'],
                ['hand', Hand, 'Pan (or Hold Space)'],
                ['pen', Pencil, 'Freehand Draw'],
                ['arrow', MoveUpRight, 'Arrow / Connector'],
              ] as const).map(([id, Icon, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTool(id)}
                  title={label}
                  className={cn(
                    'p-2 rounded-full transition-colors',
                    tool === id
                      ? 'bg-[#292A24] text-[#F8F0E2]'
                      : 'text-[#5E594D] hover:bg-[#EFE0C9]/80 hover:text-[#292A24]'
                  )}
                >
                  <Icon className="w-4 h-4" />
                </button>
              ))}

              <span className="h-5 w-[1px] bg-[#292A24]/12 mx-0.5" />

              <button
                type="button"
                onClick={() => addStickyNote('#F6E6A9')}
                title="Yellow Sticky Note"
                className="p-2 rounded-full text-[#5E594D] hover:bg-[#F6E6A9]/70 hover:text-[#292A24]"
              >
                <StickyNote className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => addStickyNote('#F0BFA8')}
                title="Terracotta Sticky Note"
                className="p-2 rounded-full text-[#C94F32] hover:bg-[#F0BFA8]/60"
              >
                <StickyNote className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => addTextBlock('script')}
                title="Add Text (Caveat)"
                className="p-2 rounded-full text-[#5E594D] hover:bg-[#EFE0C9]/80 hover:text-[#292A24]"
              >
                <Type className="w-4 h-4" />
              </button>
              {/* Add Photo Popover (Upload Image OR Paste URL) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setPhotoMenuOpen((o) => !o);
                    setStickerMenuOpen(false);
                    setPhotoUrlError(null);
                  }}
                  title="Add Polaroid Photo"
                  className={cn(
                    'p-2 rounded-full transition-colors',
                    photoMenuOpen
                      ? 'bg-[#EFE0C9] text-[#292A24]'
                      : 'text-[#5E594D] hover:bg-[#EFE0C9]/80 hover:text-[#292A24]'
                  )}
                >
                  <ImagePlus className="w-4 h-4" />
                </button>
                {photoMenuOpen && (
                  <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-64 rounded-2xl bg-[#FBF5EA] border border-[#292A24]/15 shadow-xl p-3.5 space-y-3 z-50">
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-[#292A24]/25 bg-white/80 px-3 py-2 text-xs font-medium text-[#292A24] hover:border-[#C94F32] transition-colors"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#C94F32]" />
                      Upload Image
                    </button>

                    <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-[#9C9486]">
                      <span className="flex-1 h-[1px] bg-[#292A24]/10" />
                      or
                      <span className="flex-1 h-[1px] bg-[#292A24]/10" />
                    </div>

                    <form onSubmit={handleAddPhotoUrl} className="space-y-2">
                      <div className="relative">
                        <Link2 className="w-3.5 h-3.5 text-[#7E786B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="url"
                          value={photoUrlInput}
                          onChange={(e) => {
                            setPhotoUrlInput(e.target.value);
                            setPhotoUrlError(null);
                          }}
                          placeholder="Paste image address..."
                          className="w-full pl-8 pr-2.5 py-1.5 text-xs editorial-input"
                        />
                      </div>
                      <p className="text-[10px] text-[#7E786B] leading-snug">
                        Tip: Right-click any image → <span className="font-medium text-[#5E594D]">Copy image address</span>
                      </p>
                      {photoUrlError && (
                        <p className="text-[10.5px] text-[#C94F32] leading-snug">{photoUrlError}</p>
                      )}
                      <button
                        type="submit"
                        disabled={photoUrlBusy || !photoUrlInput.trim()}
                        className="w-full rounded-full bg-[#C94F32] py-1.5 text-xs font-medium text-white hover:bg-[#AE4127] disabled:opacity-45"
                      >
                        {photoUrlBusy ? 'Loading...' : 'Add'}
                      </button>
                    </form>
                  </div>
                )}
              </div>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setStickerMenuOpen((o) => !o)}
                  title="Sticker Pack"
                  className={cn(
                    'p-2 rounded-full transition-colors',
                    stickerMenuOpen
                      ? 'bg-[#EFE0C9] text-[#292A24]'
                      : 'text-[#5E594D] hover:bg-[#EFE0C9]/80 hover:text-[#292A24]'
                  )}
                >
                  <Sticker className="w-4 h-4" />
                </button>
                {stickerMenuOpen && (
                  <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-56 rounded-2xl bg-[#FBF5EA] border border-[#292A24]/15 shadow-xl p-3 grid grid-cols-3 gap-2 z-50">
                    {STICKER_DEFS.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => addSticker(s.id)}
                        title={s.label}
                        className="p-2 rounded-xl hover:bg-[#EFE0C9]/70 flex flex-col items-center gap-1 transition-colors"
                      >
                        <VisionStickerSvg
                          stickerId={s.id}
                          color={activeColor === '#292A24' ? '#54745A' : activeColor}
                          className="w-8 h-8"
                        />
                        <span className="text-[9.5px] text-[#5E594D] truncate max-w-full">
                          {s.label.split(' ')[0]}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setTool('eraser')}
                title="Eraser"
                className={cn(
                  'p-2 rounded-full transition-colors',
                  tool === 'eraser'
                    ? 'bg-[#C94F32] text-white'
                    : 'text-[#5E594D] hover:bg-[#EFE0C9]/80 hover:text-[#292A24]'
                )}
              >
                <Eraser className="w-4 h-4" />
              </button>

              <span className="h-5 w-[1px] bg-[#292A24]/12 mx-0.5" />

              <button
                type="button"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                title="Undo"
                className="p-2 rounded-full text-[#5E594D] hover:bg-[#EFE0C9]/80 disabled:opacity-35"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                title="Redo"
                className="p-2 rounded-full text-[#5E594D] hover:bg-[#EFE0C9]/80 disabled:opacity-35"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>

              <span className="h-5 w-[1px] bg-[#292A24]/12 mx-0.5" />

              <div className="flex items-center gap-1.5 px-1">
                {EARTH_INKS.map((ink) => (
                  <button
                    key={ink.hex}
                    type="button"
                    onClick={() => setActiveColor(ink.hex)}
                    title={ink.name}
                    className={cn(
                      'w-5 h-5 rounded-full transition-transform',
                      activeColor === ink.hex &&
                        'ring-2 ring-offset-2 ring-offset-[#FBF5EA] ring-[#292A24] scale-105'
                    )}
                    style={{ backgroundColor: ink.hex }}
                  />
                ))}
              </div>

              {tool === 'arrow' && (
                <>
                  <span className="h-5 w-[1px] bg-[#292A24]/12 mx-0.5" />
                  <div className="flex items-center gap-0.5 text-[10.5px]">
                    {(['straight', 'curved', 'curly'] as ArrowStyle[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setArrowStyle(st)}
                        className={cn(
                          'px-2 py-1 rounded-full capitalize font-medium',
                          arrowStyle === st
                            ? 'bg-[#292A24] text-[#F8F0E2]'
                            : 'text-[#5E594D] hover:bg-[#EFE0C9]'
                        )}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {(tool === 'pen' || tool === 'arrow') && (
                <>
                  <span className="h-5 w-[1px] bg-[#292A24]/12 mx-0.5" />
                  <div className="flex items-center gap-1 px-1">
                    {STROKE_WIDTHS.map((sw) => (
                      <button
                        key={sw}
                        type="button"
                        onClick={() => setStrokeWidth(sw)}
                        className={cn(
                          'w-6 h-6 rounded-full flex items-center justify-center',
                          strokeWidth === sw ? 'bg-[#292A24]/12' : 'hover:bg-[#292A24]/6'
                        )}
                      >
                        <span
                          className="rounded-full bg-[#292A24]"
                          style={{ width: sw + 3, height: sw + 3 }}
                        />
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {presentMode && !isExporting && (
            <button
              data-canvas-ui
              type="button"
              onClick={() => setPresentMode(false)}
              className="absolute top-4 right-4 z-40 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FBF5EA]/95 border border-[#292A24]/14 text-xs font-medium text-[#292A24] shadow-md"
            >
              <Minimize2 className="w-3.5 h-3.5" /> Exit Focus
            </button>
          )}

          {/* Transformed 2D World Layer (direct DOM target for 60fps pan/zoom & html-to-image export!) */}
          <div
            ref={worldElRef}
            style={{
              transform: `translate3d(${panRef.current.x}px, ${panRef.current.y}px, 0) scale(${zoom})`,
              transformOrigin: '0 0',
            }}
            className="absolute inset-0"
          >
            {sortedItems.length === 0 && !isExporting && (
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none">
                <p className="font-editorial text-3xl text-[#5E594D]">A calm canvas awaits.</p>
                <p className="font-script text-[26px] text-[#7E786B] mt-1">
                  Draw, pin a Polaroid, or add your 2027 word above.
                </p>
              </div>
            )}

            {sortedItems.map((item) => (
              <MemoVisionItem
                key={item.id}
                item={item}
                isSelected={selectedId === item.id}
                isEditing={editingId === item.id}
                isExporting={isExporting}
                presentMode={presentMode}
                effectiveTool={effectiveTool}
                registerEl={registerEl}
                onStartMove={onStartMove}
                onStartResize={onStartResize}
                onStartRotate={onStartRotate}
                onStartBend={onStartBend}
                onEnterEdit={setEditingId}
                onExitEdit={() => setEditingId(null)}
                onCommitField={commitItemUpdate}
                onDuplicate={handleDuplicateSelected}
                onDelete={handleDeleteItem}
                onBringFront={handleBringFront}
                onSendBack={handleSendBack}
              />
            ))}

            {/* Zero-rerender live pen & arrow SVG overlay */}
            <svg className="absolute inset-0 w-full h-full overflow-visible pointer-events-none z-50">
              <path
                ref={draftSvgPathRef}
                d=""
                fill="none"
                stroke={activeColor}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <line
                ref={draftArrowLineRef}
                x1="0"
                y1="0"
                x2="0"
                y2="0"
                stroke={activeColor}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
              />
            </svg>
          </div>

          {/* Bottom-Left Zoom Controls (hidden during export) */}
          {!isExporting && (
            <div data-canvas-ui className="absolute bottom-4 left-4 z-40 flex items-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-full bg-[#FBF5EA]/95 border border-[#292A24]/14 px-2 py-1 shadow-sm text-xs">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.4, Math.round((z - 0.1) * 100) / 100))}
                  className="p-1 rounded-full hover:bg-[#EFE0C9]"
                  aria-label="Zoom out"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="min-w-[40px] text-center font-medium tabular-nums">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.2, Math.round((z + 0.1) * 100) / 100))}
                  className="p-1 rounded-full hover:bg-[#EFE0C9]"
                  aria-label="Zoom in"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
              <button
                type="button"
                onClick={handleFitToScreen}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#FBF5EA]/95 border border-[#292A24]/14 px-3 py-1.5 shadow-sm text-xs font-medium text-[#5E594D] hover:text-[#292A24]"
              >
                <Maximize className="w-3 h-3" /> Fit to Screen
              </button>
            </div>
          )}

          {/* Subtle Hint Pill */}
          {!presentMode && !isExporting && (
            <div className="hidden md:flex absolute bottom-4 left-1/2 -translate-x-1/2 z-30 rounded-full bg-[#FBF5EA]/90 border border-[#292A24]/10 px-3.5 py-1 text-[11px] text-[#5E594D] pointer-events-none">
              {effectiveTool === 'pen' && 'Pen active · Draw freely anywhere'}
              {effectiveTool === 'arrow' && 'Arrow active · Click & drag to connect'}
              {effectiveTool === 'hand' && 'Pan mode · Drag canvas to move'}
              {effectiveTool === 'eraser' && 'Eraser active · Click any stroke or item'}
              {effectiveTool === 'select' && 'Drag to move · Double-click to edit text · Hold Space to pan'}
            </div>
          )}
        </div>
      )}

      {/* New Board Modal */}
      <Modal open={newBoardOpen} onClose={() => setNewBoardOpen(false)} title="Create Vision Board">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!boardTitle.trim()) return;
            const created = addVisionBoard(boardTitle.trim(), boardCategory);
            setSelectedBoardId(created.id);
            setBoardOpen(true);
            setBoardTitle('');
            setNewBoardOpen(false);
          }}
          className="space-y-4"
        >
          <input
            type="text"
            value={boardTitle}
            onChange={(e) => setBoardTitle(e.target.value)}
            placeholder="e.g. 2027 Vision, Health & Peace..."
            className="w-full px-3.5 py-2.5 text-sm editorial-input"
            required
          />
          <input
            type="text"
            value={boardCategory}
            onChange={(e) => setBoardCategory(e.target.value)}
            placeholder="Category"
            className="w-full px-3.5 py-2.5 text-sm editorial-input"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNewBoardOpen(false)}
              className="px-4 py-2 text-sm rounded-full border border-[#292A24]/18"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-medium rounded-full bg-[#C94F32] text-white hover:bg-[#AE4127]"
            >
              Create
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDeleteBoard)}
        title="Delete vision board?"
        message={
          confirmDeleteBoard
            ? `Permanently delete "${confirmDeleteBoard.title}" and all elements on it?`
            : ''
        }
        onConfirm={() => {
          if (!confirmDeleteBoard) return;
          deleteVisionBoard(confirmDeleteBoard.id);
          if (selectedBoardId === confirmDeleteBoard.id) {
            const next = state.visionBoards.find((b) => b.id !== confirmDeleteBoard.id);
            setSelectedBoardId(next?.id || '');
          }
          if (confirmDeleteBoard.closeBoard) setBoardOpen(false);
        }}
        onCancel={() => setConfirmDeleteBoard(null)}
      />
    </div>
  );
};
