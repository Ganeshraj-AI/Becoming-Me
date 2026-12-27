import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, Image as ImageIcon, Sparkles, StickyNote, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Modal } from '../components/ui/Modal';
import type { VisionItem } from '../types';
import { cn } from '../utils/cn';
import { PageHeroBanner } from '../components/ui/PageHeroBanner';

const SAMPLE_IMAGES = [
  '/images/hero-coast.jpg',
  '/images/hero-lemons.jpg',
  '/images/moment-arch.jpg',
  '/images/events-poppy.jpg',
  '/images/sidebar-dome.jpg',
];

export const VisionBoardPage: React.FC = () => {
  const { state, addVisionBoard, deleteVisionBoard, addVisionItem, updateVisionItem, deleteVisionItem } = useApp();
  const [selectedBoardId, setSelectedBoardId] = useState(state.visionBoards[0]?.id || '');
  const board = state.visionBoards.find((b) => b.id === selectedBoardId) || state.visionBoards[0];

  const [newBoardOpen, setNewBoardOpen] = useState(false);
  const [boardTitle, setBoardTitle] = useState('');
  const [boardCategory, setBoardCategory] = useState('Lifestyle');

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [itemType, setItemType] = useState<VisionItem['type']>('affirmation');
  const [itemContent, setItemContent] = useState('');
  const [itemCaption, setItemCaption] = useState('');
  const [itemColor, setItemColor] = useState('#EFE0C9');

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!board || !itemContent.trim()) return;
    addVisionItem(board.id, {
      type: itemType,
      content: itemContent.trim(),
      caption: itemCaption.trim() || undefined,
      category: board.category,
      x: 40 + Math.round(Math.random() * 240),
      y: 40 + Math.round(Math.random() * 140),
      width: itemType === 'image' ? 240 : 250,
      height: itemType === 'image' ? 175 : 135,
      color: itemColor,
      rotation: (Math.random() - 0.5) * 4,
    });
    setItemContent('');
    setItemCaption('');
    setItemModalOpen(false);
  };

  return (
    <div className="min-h-screen paper-texture p-5 sm:p-8 lg:p-10 space-y-6">
      <PageHeroBanner
        eyebrow="Visual Manifestation Canvas"
        title="Vision Board"
        scriptLine="Imagine the life waiting for you."
        imageSrc="/images/moment-arch.jpg"
        accentColor="#C94F32"
        actions={
          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={() => setNewBoardOpen(true)}
              className="px-4 py-2 rounded-full text-xs font-medium border border-[#292A24]/18 bg-[#FBF5EA]/95 shadow-sm"
            >
              + New Board
            </button>
            <button
              onClick={() => setItemModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#C94F32] text-[#FBF5EA] text-sm font-medium hover:bg-[#AE4127] shadow-sm"
            >
              <Plus className="w-4 h-4" /> Add Element
            </button>
          </div>
        }
      />

      {/* Board selector */}
      <div className="flex flex-wrap items-center gap-2">
        {state.visionBoards.map((vb) => (
          <button
            key={vb.id}
            onClick={() => setSelectedBoardId(vb.id)}
            className={cn(
              'px-4 py-1.5 rounded-full text-xs font-medium border transition-colors',
              board?.id === vb.id ? 'bg-[#292A24] text-[#F8F0E2] border-[#292A24]' : 'bg-[#FBF5EA] border-[#292A24]/14'
            )}
          >
            {vb.title}
          </button>
        ))}
        {board && state.visionBoards.length > 1 && (
          <button
            onClick={() => deleteVisionBoard(board.id)}
            className="ml-auto text-xs text-[#D94B37] hover:underline"
          >
            Delete board
          </button>
        )}
      </div>

      {/* Expressive Cork / Paper Canvas */}
      {!board ? (
        <div className="editorial-panel py-20 text-center space-y-2">
          <Sparkles className="w-8 h-8 text-[#C94F32]/65 mx-auto" />
          <p className="font-editorial text-3xl text-[#292A24]">No vision boards yet.</p>
          <p className="text-xs text-[#7E786B]">Create a board to collect images, words, and affirmations that inspire you.</p>
          <button
            onClick={() => setNewBoardOpen(true)}
            className="mt-3 inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#C94F32] text-[#FBF5EA] text-xs font-medium"
          >
            <Plus className="w-3.5 h-3.5" /> Create your first board
          </button>
        </div>
      ) : (
        <div className="editorial-panel relative min-h-[540px] w-full overflow-hidden p-4 bg-[#F3E8D6]/60">
          {board.items.length === 0 ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6">
              <p className="font-editorial text-3xl text-[#5E594D]">A blank canvas awaits your vision.</p>
              <button
                onClick={() => setItemModalOpen(true)}
                className="mt-4 px-5 py-2 rounded-full bg-[#C94F32] text-white text-sm"
              >
                Add your first affirmation or image
              </button>
            </div>
          ) : (
            board.items.map((item) => (
              <motion.div
                key={item.id}
                drag
                dragMomentum={false}
                onDragEnd={(_, info) => {
                  updateVisionItem(board.id, item.id, {
                    x: Math.max(0, item.x + info.offset.x),
                    y: Math.max(0, item.y + info.offset.y),
                  });
                }}
                style={{
                  left: item.x,
                  top: item.y,
                  width: item.width,
                  rotate: item.rotation || 0,
                  backgroundColor: item.type === 'image' ? '#FBF5EA' : item.color || '#EFE0C9',
                }}
                className="absolute p-3 rounded-2xl border border-[#292A24]/14 shadow-md cursor-grab active:cursor-grabbing group"
              >
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteVisionItem(board.id, item.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#292A24] text-white flex items-center justify-center transition-opacity"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
                {item.type === 'image' ? (
                  <div>
                    <img src={item.content} alt={item.caption || 'Vision item'} className="w-full h-36 object-cover rounded-xl pointer-events-none" />
                    {item.caption && (
                      <p className="font-cormorant italic text-base text-[#292A24] mt-2 text-center">{item.caption}</p>
                    )}
                  </div>
                ) : item.type === 'affirmation' ? (
                  <p className="font-editorial text-lg leading-snug text-[#292A24] p-2 text-center">
                    “{item.content}”
                  </p>
                ) : (
                  <p className="text-xs whitespace-pre-line leading-relaxed text-[#292A24] p-1">
                    {item.content}
                  </p>
                )}
              </motion.div>
            ))
          )}
          <p className="absolute bottom-3 right-4 text-[11px] text-[#7E786B]">
            Drag any card to rearrange your board freely.
          </p>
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
            setBoardTitle('');
            setNewBoardOpen(false);
          }}
          className="space-y-4"
        >
          <input type="text" value={boardTitle} onChange={(e) => setBoardTitle(e.target.value)} placeholder="Board title" className="w-full px-3.5 py-2.5 text-sm editorial-input" required />
          <input type="text" value={boardCategory} onChange={(e) => setBoardCategory(e.target.value)} placeholder="Category" className="w-full px-3.5 py-2.5 text-sm editorial-input" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setNewBoardOpen(false)} className="px-4 py-2 text-sm rounded-full border border-[#292A24]/18">Cancel</button>
            <button type="submit" className="px-5 py-2 text-sm font-medium rounded-full bg-[#C94F32] text-white">Create</button>
          </div>
        </form>
      </Modal>

      {/* Add Element Modal */}
      <Modal open={itemModalOpen} onClose={() => setItemModalOpen(false)} title="Add to Vision Board">
        <form onSubmit={handleAddItem} className="space-y-4">
          <div className="flex gap-2">
            {([
              ['affirmation', 'Affirmation', Sparkles],
              ['note', 'Note', StickyNote],
              ['image', 'Image', ImageIcon],
            ] as const).map(([t, label, Icon]) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setItemType(t);
                  setItemContent(t === 'image' ? SAMPLE_IMAGES[0] : '');
                }}
                className={cn(
                  'flex-1 py-2 rounded-full text-xs font-medium border inline-flex items-center justify-center gap-1.5',
                  itemType === t ? 'bg-[#292A24] text-[#F8F0E2] border-[#292A24]' : 'border-[#292A24]/18'
                )}
              >
                <Icon className="w-3.5 h-3.5" /> {label}
              </button>
            ))}
          </div>
          {itemType === 'image' ? (
            <>
              <input type="text" value={itemContent} onChange={(e) => setItemContent(e.target.value)} placeholder="Image URL" className="w-full px-3.5 py-2 text-sm editorial-input" required />
              <div className="flex gap-2 overflow-x-auto pb-1">
                {SAMPLE_IMAGES.map((src) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setItemContent(src)}
                    className={cn('w-14 h-14 rounded-lg overflow-hidden shrink-0 border-2', itemContent === src ? 'border-[#C94F32]' : 'border-transparent')}
                  >
                    <img src={src} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
              <input type="text" value={itemCaption} onChange={(e) => setItemCaption(e.target.value)} placeholder="Optional caption" className="w-full px-3.5 py-2 text-sm editorial-input" />
            </>
          ) : (
            <>
              <textarea value={itemContent} onChange={(e) => setItemContent(e.target.value)} rows={3} placeholder="Write something inspiring..." className="w-full px-3.5 py-2.5 text-sm editorial-input resize-none" required />
              <div className="flex gap-2">
                {['#EFE0C9', '#F4DFB4', '#D7E0DA', '#E4ECF0', '#F3D9D2'].map((hex) => (
                  <button key={hex} type="button" onClick={() => setItemColor(hex)} className={cn('w-7 h-7 rounded-full border-2', itemColor === hex ? 'border-[#292A24]' : 'border-transparent')} style={{ backgroundColor: hex }} />
                ))}
              </div>
            </>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setItemModalOpen(false)} className="px-4 py-2 text-sm rounded-full border border-[#292A24]/18">Cancel</button>
            <button type="submit" className="px-5 py-2 text-sm font-medium rounded-full bg-[#C94F32] text-white">Add to board</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
