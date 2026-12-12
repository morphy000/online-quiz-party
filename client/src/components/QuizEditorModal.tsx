import React, { useState } from 'react';
import { Plus, Trash2, X, CheckCircle2, Sparkles } from 'lucide-react';
import { QuizQuestion } from '../types';

interface QuizEditorModalProps {
  initialTitle: string;
  initialQuestions: QuizQuestion[];
  onSave: (title: string, questions: QuizQuestion[]) => void;
  onClose: () => void;
}

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

export const QuizEditorModal: React.FC<QuizEditorModalProps> = ({
  initialTitle,
  initialQuestions,
  onSave,
  onClose
}) => {
  const [title, setTitle] = useState(initialTitle || 'Мой супер-квиз');
  const [questions, setQuestions] = useState<QuizQuestion[]>(
    initialQuestions.length > 0
      ? initialQuestions.map((q) => {
          const padded = [...q.options];
          while (padded.length < 4) padded.push('');
          return { ...q, options: padded.slice(0, 4) };
        })
      : [
          {
            id: 'q-1',
            text: '',
            options: ['', '', '', ''],
            correctIndex: 0,
            funFact: ''
          }
        ]
  );
  const [error, setError] = useState('');

  const updateQuestion = (idx: number, patch: Partial<QuizQuestion>) => {
    setError('');
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  };

  const updateOption = (qIdx: number, optIdx: number, val: string) => {
    setError('');
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const nextOpts = [...q.options];
        nextOpts[optIdx] = val;
        return { ...q, options: nextOpts };
      })
    );
  };

  const addQuestion = () => {
    setQuestions((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}-${prev.length + 1}`,
        text: '',
        options: ['', '', '', ''],
        correctIndex: 0,
        funFact: ''
      }
    ]);
  };

  const removeQuestion = (idx: number) => {
    if (questions.length <= 1) return;
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = () => {
    const valid = questions
      .map((q) => ({
        ...q,
        text: q.text.trim(),
        options: q.options.map((o) => o.trim())
      }))
      .filter((q) => q.text.length > 0 && q.options.filter(Boolean).length >= 2);

    if (valid.length === 0) {
      setError('Добавьте хотя бы один вопрос с текстом и минимум двумя вариантами ответа.');
      return;
    }

    const normalized = valid.map((q) => {
      const nonEmptyOpts: string[] = [];
      let newCorrect = 0;
      q.options.forEach((opt, i) => {
        if (opt) {
          if (i === q.correctIndex) newCorrect = nonEmptyOpts.length;
          nonEmptyOpts.push(opt);
        }
      });
      return {
        ...q,
        options: nonEmptyOpts,
        correctIndex: newCorrect
      };
    });

    onSave(title.trim() || 'Авторский квиз', normalized);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/75 backdrop-blur-md">
      <div className="glass-card w-full max-w-3xl max-h-[90vh] rounded-3xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-fuchsia-400" />
            <h2 className="font-display text-xl font-bold text-white">Конструктор квиза</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-white/10 text-white/70 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 sm:p-6 space-y-5 flex-1">
          <div>
            <label className="block text-xs uppercase tracking-wider text-white/60 font-bold mb-1.5">
              Название квиза
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={60}
              placeholder="Например: Вечерний квиз для друзей"
              className="w-full px-4 py-3 rounded-2xl bg-white/10 border border-white/15 text-white placeholder-white/40 focus:outline-none focus:border-fuchsia-400 font-bold"
            />
          </div>

          {questions.map((q, qIdx) => (
            <div
              key={q.id}
              className="rounded-2xl bg-white/[0.06] border border-white/12 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-cyan-300">
                  Вопрос #{qIdx + 1}
                </span>
                {questions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeQuestion(qIdx)}
                    className="text-xs text-rose-300 hover:text-rose-200 flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-rose-500/20 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Удалить
                  </button>
                )}
              </div>

              <input
                type="text"
                value={q.text}
                onChange={(e) => updateQuestion(qIdx, { text: e.target.value })}
                placeholder="Введите текст вопроса..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/25 border border-white/15 text-white placeholder-white/35 focus:outline-none focus:border-cyan-400 font-semibold"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {q.options.map((opt, oIdx) => {
                  const isCorrect = q.correctIndex === oIdx;
                  return (
                    <div
                      key={oIdx}
                      className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 border transition ${
                        isCorrect
                          ? 'bg-emerald-500/20 border-emerald-400/70'
                          : 'bg-black/20 border-white/10'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => updateQuestion(qIdx, { correctIndex: oIdx })}
                        title="Отметить как правильный ответ"
                        className={`shrink-0 w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs transition ${
                          isCorrect
                            ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/40'
                            : 'bg-white/10 text-white/60 hover:bg-white/20'
                        }`}
                      >
                        {isCorrect ? <CheckCircle2 className="w-4 h-4" /> : OPTION_LABELS[oIdx]}
                      </button>
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => updateOption(qIdx, oIdx, e.target.value)}
                        placeholder={`Вариант ${OPTION_LABELS[oIdx]}`}
                        className="w-full bg-transparent text-sm text-white placeholder-white/35 focus:outline-none"
                      />
                    </div>
                  );
                })}
              </div>

              <input
                type="text"
                value={q.funFact || ''}
                onChange={(e) => updateQuestion(qIdx, { funFact: e.target.value })}
                placeholder="Интересный факт после ответа (необязательно)"
                className="w-full px-3.5 py-2 rounded-xl bg-black/15 border border-white/10 text-xs text-white/85 placeholder-white/30 focus:outline-none focus:border-purple-400"
              />
            </div>
          ))}

          <button
            type="button"
            onClick={addQuestion}
            className="w-full py-3 rounded-2xl border-2 border-dashed border-white/20 hover:border-cyan-400/60 hover:bg-cyan-400/10 text-cyan-200 font-bold text-sm flex items-center justify-center gap-2 transition"
          >
            <Plus className="w-4 h-4" />
            Добавить ещё вопрос
          </button>

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-sm font-semibold">
              {error}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-white/10 bg-black/20">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white/80 font-bold text-sm transition"
          >
            Отмена
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="arcade-btn px-6 py-2.5 rounded-xl bg-gradient-to-r from-fuchsia-500 to-cyan-500 text-white font-extrabold text-sm shadow-lg shadow-fuchsia-500/30 hover:brightness-110"
          >
            Сохранить ({questions.length} вопр.)
          </button>
        </div>
      </div>
    </div>
  );
};
