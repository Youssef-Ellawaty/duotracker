import React, { useEffect, useMemo, useState } from 'react';
import { X, Plus, Sparkles, BookOpen, PenTool, Layers, Tag } from 'lucide-react';
import { RotationItem, RotationItemType, TrackType } from '../../types';
import {
  createRotationItemId,
  generateItemsForSubject,
  getItemTypeLabel,
  getRotationSubjectsForTrack,
  getSubjectPreset,
} from '../../data/rotationDefaults';

interface RotationItemModalProps {
  isOpen: boolean;
  mode: 'ADD' | 'EDIT';
  track: TrackType;
  contextLabel: string; // e.g., "Day 1" or "مهام النهارده"
  editingItem?: RotationItem | null;
  onClose: () => void;
  onSubmitItems: (items: RotationItem[]) => void;
}

const ITEM_TYPES: { id: RotationItemType; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'LECTURE', label: 'شرح', icon: BookOpen },
  { id: 'PRACTICE', label: 'حل', icon: PenTool },
  { id: 'COMBINED', label: 'شرح + حل', icon: Layers },
  { id: 'CUSTOM', label: 'عام', icon: Tag },
];

export const RotationItemModal: React.FC<RotationItemModalProps> = ({
  isOpen,
  mode,
  track,
  contextLabel,
  editingItem,
  onClose,
  onSubmitItems,
}) => {
  const trackSubjects = useMemo(() => getRotationSubjectsForTrack(track), [track]);

  const [addTab, setAddTab] = useState<'SUBJECT' | 'CUSTOM'>('SUBJECT');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('chemistry');
  const [subjectMode, setSubjectMode] = useState<'AUTO' | 'LECTURE' | 'PRACTICE' | 'COMBINED'>('AUTO');

  const [customTitle, setCustomTitle] = useState<string>('');
  const [customType, setCustomType] = useState<RotationItemType>('CUSTOM');

  const selectedPreset =
    trackSubjects.find((s) => s.id === selectedSubjectId) ||
    getSubjectPreset(selectedSubjectId) ||
    trackSubjects[0];

  useEffect(() => {
    if (!isOpen) return;

    if (mode === 'EDIT' && editingItem) {
      setCustomTitle(editingItem.title);
      setCustomType(editingItem.type);
    } else {
      setAddTab('SUBJECT');
      setSelectedSubjectId(trackSubjects[0]?.id || 'chemistry');
      setSubjectMode('AUTO');
      setCustomTitle('');
      setCustomType('CUSTOM');
    }
  }, [isOpen, mode, editingItem, trackSubjects]);

  useEffect(() => {
    if (!isOpen || mode !== 'ADD') return;
    setSubjectMode('AUTO');
  }, [selectedSubjectId, isOpen, mode]);

  if (!isOpen) return null;

  const previewItems: RotationItem[] =
    mode === 'ADD' && addTab === 'SUBJECT' && selectedPreset
      ? generateItemsForSubject(selectedPreset.id, subjectMode)
      : [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (mode === 'EDIT' && editingItem) {
      const trimmed = customTitle.trim();
      if (!trimmed) return;
      const { durationMinutes: _unused, ...rest } = editingItem;
      void _unused;
      onSubmitItems([
        {
          ...rest,
          title: trimmed,
          type: customType,
        },
      ]);
      onClose();
      return;
    }

    if (addTab === 'SUBJECT') {
      if (previewItems.length === 0) return;
      onSubmitItems(previewItems);
      onClose();
    } else {
      const trimmed = customTitle.trim();
      if (!trimmed) return;
      onSubmitItems([
        {
          id: createRotationItemId('cst'),
          subjectId: 'custom',
          subjectLabel: trimmed,
          title: trimmed,
          type: customType,
        },
      ]);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm"
      dir="rtl"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg glass-panel rounded-2xl border border-slate-700/80 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/80">
          <div>
            <h3 className="text-base font-bold text-white">
              {mode === 'EDIT' ? 'تعديل العنصر' : 'إضافة مادة أو مهمة'}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              داخل <span className="text-emerald-400 font-semibold" dir="ltr">{contextLabel}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-5 flex-1">
          {mode === 'ADD' && (
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-950/80 border border-slate-800/80">
              <button
                type="button"
                onClick={() => setAddTab('SUBJECT')}
                className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                  addTab === 'SUBJECT'
                    ? 'bg-slate-800 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                <span>اختيار مادة</span>
              </button>
              <button
                type="button"
                onClick={() => setAddTab('CUSTOM')}
                className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                  addTab === 'CUSTOM'
                    ? 'bg-slate-800 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Plus className="w-3.5 h-3.5 text-sky-400" />
                <span>مهمة مخصصة</span>
              </button>
            </div>
          )}

          {mode === 'ADD' && addTab === 'SUBJECT' && selectedPreset ? (
            <div className="space-y-4">
              {/* Subject Picker Grid (Filtered by Track) */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">
                  المادة ({track === 'SCI_BIO' ? 'علمي علوم' : 'علمي رياضة'})
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {trackSubjects.map((subject) => {
                    const isSelected = subject.id === selectedPreset.id;
                    return (
                      <button
                        key={subject.id}
                        type="button"
                        onClick={() => setSelectedSubjectId(subject.id)}
                        className={`px-3 py-2.5 rounded-xl border text-right transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          isSelected
                            ? `${subject.cardTintClass} ${subject.borderClass} ring-1 ring-white/15`
                            : 'bg-slate-900/60 border-slate-800/80 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${subject.dotClass}`} />
                          <span className={`text-xs font-bold truncate ${isSelected ? 'text-white' : 'text-slate-300'}`}>
                            {subject.labelAr}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-500 font-medium shrink-0">
                          {subject.rule === 'COMBINED_ONE'
                            ? 'مدمج'
                            : subject.rule === 'PRACTICE_ONE'
                              ? 'حل فقط'
                              : '2 عنصر'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mode Override */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">
                  طريقة الإضافة
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {[
                    {
                      id: 'AUTO' as const,
                      label:
                        selectedPreset.rule === 'COMBINED_ONE'
                          ? 'تلقائي (مدمج)'
                          : selectedPreset.rule === 'PRACTICE_ONE'
                            ? 'تلقائي (حل)'
                            : 'تلقائي (شرح + حل)',
                    },
                    { id: 'LECTURE' as const, label: 'شرح فقط' },
                    { id: 'PRACTICE' as const, label: 'حل فقط' },
                    { id: 'COMBINED' as const, label: 'عنصر مدمج' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSubjectMode(opt.id)}
                      className={`py-2 px-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                        subjectMode === opt.id
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                          : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Preview */}
              <div className="rounded-xl bg-slate-950/60 border border-slate-800/80 p-3 space-y-2">
                <div className="text-[11px] font-semibold text-slate-400">
                  سيتم إضافة ({previewItems.length}):
                </div>
                <div className="space-y-1.5">
                  {previewItems.map((item, idx) => (
                    <div
                      key={`${item.type}_${idx}`}
                      className="flex items-center justify-between gap-2 text-xs text-slate-100"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${selectedPreset.dotClass}`} />
                        <span className="font-semibold truncate">{item.title}</span>
                      </div>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {getItemTypeLabel(item.type)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  اسم العنصر أو المهمة
                </label>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="مثال: مراجعة كويز · حفظ كلمات · جيم"
                  autoFocus
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/75 border border-slate-800 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500/50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">
                  النوع
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {ITEM_TYPES.map((t) => {
                    const Icon = t.icon;
                    const active = customType === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setCustomType(t.id)}
                        className={`py-2 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                          active
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                            : 'bg-slate-900/60 border-slate-800/80 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800/70">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300 transition-colors cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={mode === 'EDIT' || addTab === 'CUSTOM' ? !customTitle.trim() : previewItems.length === 0}
              className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold text-slate-950 transition-colors cursor-pointer"
            >
              {mode === 'EDIT'
                ? 'حفظ التعديل'
                : addTab === 'SUBJECT'
                  ? `إضافة (${previewItems.length})`
                  : 'إضافة العنصر'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
