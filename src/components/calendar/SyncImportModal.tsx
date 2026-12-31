import React, { useRef, useState } from 'react';
import { Upload, FileText, Trash2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import {
  LIFE_RHYTHM_LAYERS,
  parseIcsFile,
  type ImportedIcsRecord,
  type LifeRhythmLayerId,
  type ParsedIcsEvent,
} from '../../utils/calendarLayers';

interface SyncImportModalProps {
  open: boolean;
  onClose: () => void;
  layerLabels: Record<LifeRhythmLayerId, string>;
  importedRecords: ImportedIcsRecord[];
  onImportEvents: (events: ParsedIcsEvent[], layerId: LifeRhythmLayerId, fileName: string) => void;
  onRemoveImport: (recordId: string) => void;
}

export const SyncImportModal: React.FC<SyncImportModalProps> = ({
  open,
  onClose,
  layerLabels,
  importedRecords,
  onImportEvents,
  onRemoveImport,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [selectedLayer, setSelectedLayer] = useState<LifeRhythmLayerId>('focus');
  const [fileName, setFileName] = useState<string>('');
  const [parsedEvents, setParsedEvents] = useState<ParsedIcsEvent[] | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<ImportedIcsRecord | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setParseError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const items = parseIcsFile(String(reader.result || ''));
        if (items.length === 0) {
          setParsedEvents([]);
          setParseError('No valid calendar events were found in this .ics file.');
        } else {
          setParsedEvents(items);
        }
      } catch {
        setParsedEvents(null);
        setParseError('Could not read this .ics file. Please check the file format.');
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmImport = () => {
    if (!parsedEvents || parsedEvents.length === 0) return;
    onImportEvents(parsedEvents, selectedLayer, fileName || 'calendar.ics');
    setParsedEvents(null);
    setFileName('');
    setParseError(null);
    if (fileRef.current) fileRef.current.value = '';
    onClose();
  };

  const handleClose = () => {
    setParsedEvents(null);
    setFileName('');
    setParseError(null);
    if (fileRef.current) fileRef.current.value = '';
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Import .ics"
      subtitle="Bring in timetables, holidays, or saved calendars from an .ics file."
    >
      <div className="space-y-5">
        <div className="rounded-2xl border border-[#292A24]/12 bg-[#FBF5EA]/70 p-5 space-y-4">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EFE0C9] text-[#292A24]">
              <Upload className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-editorial text-lg font-semibold leading-tight text-[#292A24]">
                Choose a calendar file
              </h3>
              <p className="text-xs text-[#5E594D] mt-0.5">
                Reads titles, dates, times, descriptions, and basic recurrence rules.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-[11px] font-medium text-[#5E594D] mb-1">
                Assign to Life Rhythm layer
              </label>
              <select
                value={selectedLayer}
                onChange={(e) => setSelectedLayer(e.target.value as LifeRhythmLayerId)}
                className="w-full px-3 py-2 text-xs editorial-input"
              >
                {LIFE_RHYTHM_LAYERS.map((layer) => (
                  <option key={layer.id} value={layer.id}>
                    {layerLabels[layer.id] || layer.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col justify-end">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-[#292A24]/25 bg-white/75 px-3 py-2 text-xs font-medium text-[#292A24] hover:border-[#C94F32] transition-colors truncate"
              >
                <Upload className="h-3.5 w-3.5 shrink-0 text-[#C94F32]" />
                <span className="truncate">{fileName ? fileName : 'Choose .ics file'}</span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".ics,text/calendar"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </div>

          {parseError && (
            <p className="text-xs text-[#B5432F]">{parseError}</p>
          )}

          {parsedEvents && parsedEvents.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#E7EFE8]/70 px-3 py-2.5 border border-[#54745A]/20">
              <span className="text-xs text-[#3C5641]">
                Ready to import <strong>{parsedEvents.length}</strong>{' '}
                {parsedEvents.length === 1 ? 'event' : 'events'}.
              </span>
              <button
                type="button"
                onClick={handleConfirmImport}
                className="rounded-full bg-[#C94F32] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#AE4127] transition-colors"
              >
                Import Events
              </button>
            </div>
          )}
        </div>

        {/* Imported Calendars Tracker */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="font-editorial text-lg font-semibold text-[#292A24]">
              Imported Calendars
            </h4>
            <span className="text-[11px] text-[#7E786B]">
              {importedRecords.length} {importedRecords.length === 1 ? 'file' : 'files'}
            </span>
          </div>

          {importedRecords.length === 0 ? (
            <p className="text-xs text-[#7E786B] rounded-xl border border-dashed border-[#292A24]/14 bg-[#FBF5EA]/45 px-4 py-4 text-center">
              No .ics files imported yet.
            </p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
              {importedRecords.map((rec) => (
                <div
                  key={rec.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#292A24]/10 bg-[#FBF5EA]/75 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="h-4 w-4 shrink-0 text-[#5C7B8E]" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#292A24] truncate">{rec.fileName}</p>
                      <p className="text-[10.5px] text-[#7E786B]">
                        {rec.eventCount} {rec.eventCount === 1 ? 'event' : 'events'} · Imported {rec.importedAt}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfirmRemove(rec)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-[#9E3F2C] hover:bg-[#D94B37]/10 transition-colors"
                  >
                    <Trash2 className="h-3 w-3" />
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmRemove)}
        title="Remove imported calendar?"
        message={
          confirmRemove
            ? `This will remove "${confirmRemove.fileName}" and its ${confirmRemove.eventCount} imported ${confirmRemove.eventCount === 1 ? 'event' : 'events'}.`
            : ''
        }
        confirmLabel="Remove"
        onConfirm={() => {
          if (confirmRemove) onRemoveImport(confirmRemove.id);
        }}
        onCancel={() => setConfirmRemove(null)}
      />
    </Modal>
  );
};
