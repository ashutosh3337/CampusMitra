import { memo } from 'react';
import { motion } from 'motion/react';
import { AlertCircle, Building2, Check } from 'lucide-react';
import { CAMPUS_BUILDINGS } from '../../lib/seed-data';
import { cn } from '../../lib/utils';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { EASE_OUT_EXPO } from '../ui/motion';
import { ROOM_PRESETS } from './report-constants';

export interface ReportLocationFieldsProps {
  building: string;
  floor: string;
  roomOrArea: string;
  roomError?: string;
  onSelectBuilding: (building: string) => void;
  onSelectFloor: (floor: string) => void;
  onChangeRoom: (room: string) => void;
}

/**
 * Step 2 campus location selector featuring visual building cards, floor chips,
 * and room quick-fill presets.
 */
export const ReportLocationFields = memo(function ReportLocationFields({
  building,
  floor,
  roomOrArea,
  roomError,
  onSelectBuilding,
  onSelectFloor,
  onChangeRoom,
}: ReportLocationFieldsProps) {
  const selectedBuildingMeta =
    CAMPUS_BUILDINGS.find((b) => b.building === building) ?? CAMPUS_BUILDINGS[0];
  const roomSuggestions = ROOM_PRESETS[selectedBuildingMeta.zone] ?? ROOM_PRESETS.Academic;

  return (
    <motion.div
      key="step-2"
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -10 }}
      transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
      className="space-y-5"
    >
      <div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Pinpoint the campus location
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Tap a building and floor so the nearest technician is dispatched accurately.
        </p>
      </div>

      {/* Visual Building Chips */}
      <div>
        <Label required>Campus Building</Label>
        <div
          className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
          role="group"
          aria-label="Select campus building"
        >
          {CAMPUS_BUILDINGS.map((b) => {
            const selected = building === b.building;
            return (
              <motion.button
                key={b.building}
                type="button"
                whileTap={{ scale: 0.985 }}
                aria-pressed={selected}
                onClick={() => onSelectBuilding(b.building)}
                className={cn(
                  'flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/70 dark:focus-visible:ring-sky-400/70',
                  selected
                    ? 'border-blue-600/50 dark:border-sky-400/50 bg-blue-50/90 dark:bg-sky-400/12 shadow-xs'
                    : 'border-slate-900/[0.08] dark:border-white/[0.08] bg-white dark:bg-white/[0.02] hover:border-slate-300 dark:hover:border-white/[0.16]'
                )}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span
                    className={cn(
                      'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                      selected
                        ? 'bg-blue-700 text-white dark:bg-sky-400 dark:text-[#060913]'
                        : 'bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-slate-400'
                    )}
                  >
                    <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p
                      className={cn(
                        'text-xs font-semibold leading-snug',
                        selected
                          ? 'text-blue-900 dark:text-sky-100'
                          : 'text-slate-800 dark:text-slate-200'
                      )}
                    >
                      {b.building}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {b.zone} · {b.floors.length} floors
                    </p>
                  </div>
                </div>
                {selected && (
                  <Check
                    className="h-4 w-4 shrink-0 text-blue-700 dark:text-sky-400 mt-0.5"
                    aria-hidden="true"
                  />
                )}
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Visual Floor Chips */}
      <div>
        <Label required>Floor Level</Label>
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Select floor level"
        >
          {selectedBuildingMeta.floors.map((floorOption) => {
            const selected = floor === floorOption;
            return (
              <motion.button
                key={floorOption}
                type="button"
                whileTap={{ scale: 0.96 }}
                aria-pressed={selected}
                onClick={() => onSelectFloor(floorOption)}
                className={cn(
                  'rounded-xl border px-3.5 py-2 text-xs font-medium transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/70 dark:focus-visible:ring-sky-400/70',
                  selected
                    ? 'border-blue-600/50 dark:border-sky-400/50 bg-blue-700 text-white dark:bg-sky-400 dark:text-[#060913] font-semibold shadow-xs'
                    : 'border-slate-900/[0.08] dark:border-white/[0.08] bg-white dark:bg-white/[0.02] text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-white/[0.16]'
                )}
              >
                {floorOption}
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Room / Specific Area */}
      <div>
        <Label htmlFor="issue-room" required>
          Room, Lab, or Specific Area
        </Label>
        <Input
          id="issue-room"
          placeholder="e.g., Lab 204, Lecture Hall 105, Room 312"
          value={roomOrArea}
          maxLength={80}
          onChange={(e) => onChangeRoom(e.target.value)}
          hasError={Boolean(roomError)}
          aria-describedby={roomError ? 'issue-room-error' : undefined}
        />
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-slate-400 dark:text-slate-500 mr-1">
            Quick fill:
          </span>
          {roomSuggestions.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => onChangeRoom(preset)}
              className="rounded-lg border border-slate-900/[0.08] dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.03] px-2.5 py-1 text-[11px] text-slate-600 dark:text-slate-300 hover:border-blue-600/40 dark:hover:border-sky-400/40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/70 dark:focus-visible:ring-sky-400/70"
            >
              {preset}
            </button>
          ))}
        </div>
        {roomError && (
          <p
            id="issue-room-error"
            role="alert"
            className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {roomError}
          </p>
        )}
      </div>
    </motion.div>
  );
});
