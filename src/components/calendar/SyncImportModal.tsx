import React, { useRef, useState } from 'react';
import { Upload, RefreshCw, CheckCircle2, Circle } from 'lucide-react';
import { Modal } from '../ui/Modal';
import {
  LIFE_RHYTHM_LAYERS,
  parseIcsFile,
  type LifeRhythmLayerId,
  type ParsedIcsEvent,
} from '../../utils/calendarLayers';
import { cn } from '../../utils/cn';

interface SyncImportModalProps {
  open: boolean;
  onClose: () => void;
  googleConnected: boolean;
  onToggleGoogleSync: () => void;
  onImportEvents: (events: ParsedIcsEvent[], layerId: LifeRhythmLayerId) => void;
}

export const SyncImportModal: React.FC<SyncImportModalProps> = ({
  open,
  onClose,
  googleConnected,
  onToggleGoogleSync,
  onImportEvents,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [selectedLayer, setSelectedLayer] = useState<LifeRhythmLayerId>('focus');
  const [fileName, setFileName] = useState<string>('');
  const [parsedEvents, setParsedEvents] = useState<ParsedIcsEvent[] | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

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
    onImportEvents(parsedEvents, selectedLayer);
    setParsedEvents(null);
    setFileName('');
    setParseError(null);
    onClose();
  };

  const handleClose = () => {
    setParsedEvents(null);
    setFileName('');
    setParseError(null);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Sync & Import"
      subtitle="Bring in timetables, holidays, or connect an external calendar."
    >
      <div className="space-y-5">
        {/* Option 1: .ics File Import */}
        <section className="rounded-2xl border border-[#292A24]/12 bg-[#FBF5EA]/70 p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EFE0C9] text-[#292A24]">
              <Upload className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-editorial text-lg font-semibold leading-tight text-[#292A24]">
                Import .ics file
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
                    {layer.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col justify-end">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-[#292A24]/25 bg-white/75 px-3 py-2 text-xs font-medium text-[#292A24] hover:border-[#C94F32] transition-colors"
              >
                <Upload className="h-3.5 w-3.5 text-[#C94F32]" />
                {fileName ? fileName : 'Choose .ics file'}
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
        </section>

        {/* Option 2: Google Calendar Sync (Optional Stub/Hook) */}
        <section className="rounded-2xl border border-[#292A24]/12 bg-[#FBF5EA]/70 p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E7EEF2] text-[#5C7B8E]">
                <RefreshCw className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-editorial text-lg font-semibold leading-tight text-[#292A24]">
                  Google Calendar Sync
                </h3>
                <p className="text-xs text-[#5E594D] mt-0.5">
                  Optional two-way OAuth sync placeholder ready for API integration.
                </p>
              </div>
            </div>

            <span
              className={cn(
                'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-medium border',
                googleConnected
                  ? 'bg-[#E7EFE8] text-[#3C5641] border-[#54745A]/25'
                  : 'bg-white/70 text-[#7E786B] border-[#292A24]/12'
              )}
            >
              {googleConnected ? (
                <CheckCircle2 className="h-3 w-3 text-[#54745A]" />
              ) : (
                <Circle className="h-2.5 w-2.5 text-[#9C9486]" />
              )}
              {googleConnected ? 'Connected' : 'Not connected'}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-[11px] text-[#7E786B]">
              Connecting Google Calendar is completely optional.
            </p>
            <button
              type="button"
              onClick={onToggleGoogleSync}
              className={cn(
                'rounded-full px-4 py-1.5 text-xs font-medium transition-colors border',
                googleConnected
                  ? 'border-[#292A24]/18 bg-white text-[#5E594D] hover:bg-[#EFE0C9]/50'
                  : 'border-[#5C7B8E] bg-[#5C7B8E] text-white hover:bg-[#4B6677]'
              )}
            >
              {googleConnected ? 'Disconnect' : 'Connect Google Calendar'}
            </button>
          </div>
        </section>
      </div>
    </Modal>
  );
};
