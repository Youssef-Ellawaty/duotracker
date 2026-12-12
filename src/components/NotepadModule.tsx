import React, { useState, useEffect } from 'react';
import { BookOpen, Check, Save } from 'lucide-react';

interface NotepadModuleProps {
  initialNotes: string;
  onSaveNotes: (notes: string) => void;
  isReadOnly?: boolean;
}

export const NotepadModule: React.FC<NotepadModuleProps> = ({
  initialNotes,
  onSaveNotes,
  isReadOnly = false,
}) => {
  const [notes, setNotes] = useState(initialNotes);
  const [isSaved, setIsSaved] = useState(false);

  useEffect(() => {
    setNotes(initialNotes);
  }, [initialNotes]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setNotes(val);
    onSaveNotes(val);
    setIsSaved(true);
    window.setTimeout(() => setIsSaved(false), 1800);
  };

  return (
    <section className="glass-panel rounded-2xl p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-white">Weekly Notepad</h3>
            <p className="text-[11px] text-slate-400">ملاحظاتك ومهام المذاكرة للأسبوع الحالي</p>
          </div>
        </div>

        {!isReadOnly && (
          <div className="text-[11px] font-semibold">
            {isSaved ? (
              <span className="text-emerald-400 flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> تم الحفظ
              </span>
            ) : (
              <span className="text-slate-500 flex items-center gap-1">
                <Save className="w-3.5 h-3.5" /> حفظ تلقائي
              </span>
            )}
          </div>
        )}
      </div>

      {isReadOnly ? (
        <div className="w-full min-h-[96px] p-3.5 rounded-xl bg-slate-950/70 border border-slate-800/80 text-slate-300 text-xs sm:text-sm whitespace-pre-line leading-relaxed">
          {notes || 'لا توجد ملاحظات مسجلة لهذا الأسبوع بعد.'}
        </div>
      ) : (
        <textarea
          rows={3}
          value={notes}
          onChange={handleChange}
          placeholder="• اكتب خطة الأسبوع أو الدروس المهمة للمراجعة..."
          className="w-full p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 text-white text-xs sm:text-sm focus:outline-none focus:border-emerald-500/70 transition-colors leading-relaxed placeholder:text-slate-600 resize-y"
        />
      )}
    </section>
  );
};
