import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Equal, Plus, Sparkles } from 'lucide-react';
import type { CollegeData } from '../types';

interface LogoStorySectionProps {
  logoStory: CollegeData['logoStory'];
  logoSrc: string;
}

function SymbolIcon({ type }: { type: string }) {
  if (type === 'swan') {
    return (
      <svg viewBox="0 0 64 64" className="w-14 h-14 text-current" fill="currentColor" aria-hidden="true">
        <path d="M40.5 14c-4.5 0-7.5 3.4-7.5 7.6 0 2.5 1.1 4.6 2.1 6.7 1.1 2.2 1.8 4.4 1.1 6.8-.9 3-4 4.8-7.4 4.8-4.7 0-8.9-2.8-12.5-6.6-1.7-1.8-3.8-2.6-5.7-2.2 1.8 4.4 2.5 8.1 1.6 12.1-.6 2.7 1.5 6.4 6 8.3 5.2 2.2 12.7 2.5 18.8 1.5 9.1-1.4 15.2-6.7 15.2-13.5 0-3.3-1.4-6.3-4.2-8.2-2.6-1.8-5.1-.5-5.6-2.5-.6-2.4 1.3-5.2 2.3-7.6.8-2 .9-3.9-.3-5.4-.9-1.1-2.2-1.8-3.8-1.8Zm3.1 4.8c.5 0 .9.4.9.9s-.4.9-.9.9-.9-.4-.9-.9.4-.9.9-.9Z" />
      </svg>
    );
  }
  if (type === 'shield') {
    return (
      <svg viewBox="0 0 64 64" className="w-14 h-14 text-current" fill="currentColor" aria-hidden="true">
        <path d="M32 7C22 11 13 11 11 12v19c0 14.5 10.6 23.6 21 27 10.4-3.4 21-12.5 21-27V12c-2-1-11-1-21-5Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" className="w-14 h-14 text-current" fill="currentColor" aria-hidden="true">
      <path d="M28 8h8v17.2l14.9-8.6 4 6.9L40 32l14.9 8.5-4 6.9L36 38.8V56h-8V38.8l-14.9 8.6-4-6.9L24 32 9.1 23.5l4-6.9L28 25.2V8Z" />
    </svg>
  );
}

export function LogoStorySection({ logoStory, logoSrc }: LogoStorySectionProps) {
  const [selectedKey, setSelectedKey] = useState<string>('swan');
  const activeElement = logoStory.elements.find((e) => e.key === selectedKey) || logoStory.elements[0];

  return (
    <section className="glass-card rounded-3xl p-6 sm:p-8 relative overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-ruas-crimson">
            <Sparkles className="w-3.5 h-3.5" />
            Institutional Identity
          </span>
          <h3 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-plum-900 dark:text-white mt-1">
            {logoStory.title}
          </h3>
          <p className="text-sm text-[var(--text-muted)] mt-1 max-w-xl">{logoStory.summary}</p>
        </div>
        <span className="text-[11px] text-[var(--text-muted)] italic">Click any emblem to explore its meaning</span>
      </div>

      {/* Equation strip matching uploaded brand sheet */}
      <div className="flex flex-col lg:flex-row items-center justify-between gap-4 lg:gap-3">
        {logoStory.elements.map((el, idx) => {
          const active = el.key === selectedKey;
          return (
            <div key={el.key} className="flex items-center gap-3 w-full lg:w-auto flex-1 justify-center">
              <motion.button
                type="button"
                whileHover={{ y: -4, scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setSelectedKey(el.key)}
                className={`flex-1 max-w-[230px] rounded-2xl p-5 flex flex-col items-center text-center transition-all cursor-pointer border ${
                  active
                    ? 'bg-plum-100/90 dark:bg-plum-800/50 border-plum-600/40 shadow-lg shadow-plum-900/10'
                    : 'bg-[var(--surface-subtle)]/65 border-transparent hover:border-[var(--border-subtle)]'
                }`}
              >
                <div
                  className={`transition-colors ${
                    active ? 'text-plum-800 dark:text-orange-300' : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  <SymbolIcon type={el.key} />
                </div>
                <p className="font-display font-bold text-sm mt-3 text-[var(--text-primary)]">{el.title}</p>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">{el.meaning}</p>
              </motion.button>

              {idx < logoStory.elements.length - 1 && (
                <div className="hidden lg:flex w-8 h-8 rounded-full bg-[var(--surface-subtle)] items-center justify-center text-[var(--text-muted)] shrink-0">
                  <Plus className="w-4 h-4" />
                </div>
              )}
            </div>
          );
        })}

        <div className="hidden lg:flex w-8 h-8 rounded-full bg-[var(--surface-subtle)] items-center justify-center text-[var(--text-muted)] shrink-0">
          <Equal className="w-4 h-4" />
        </div>

        {/* Final Combined Crest */}
        <motion.div
          whileHover={{ scale: 1.05, rotate: -1 }}
          className="flex-1 max-w-[220px] rounded-2xl p-5 bg-white dark:bg-[#1E1138] border border-orange-500/25 shadow-xl shadow-orange-600/10 flex flex-col items-center text-center"
        >
          <div className="w-16 h-16 flex items-center justify-center">
            <img src={logoSrc} alt="The new Ramaiah logo" className="w-14 h-14 object-contain drop-shadow-md" />
          </div>
          <p className="font-display font-bold text-sm mt-2.5 ruas-text-gradient">The Ramaiah Crest</p>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Knowledge · Legacy · Light</p>
        </motion.div>
      </div>

      {/* Animated Detail Description */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeElement.key}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2 }}
          className="mt-6 rounded-2xl px-5 py-4 bg-gradient-to-r from-plum-100/80 via-white/60 to-orange-500/10 dark:from-plum-800/40 dark:via-transparent dark:to-orange-500/10 border border-[var(--border-subtle)]"
        >
          <p className="text-sm font-bold text-plum-900 dark:text-orange-300">
            {activeElement.title} — {activeElement.meaning}
          </p>
          <p className="text-sm text-[var(--text-secondary)] mt-1 leading-relaxed">
            {activeElement.description}
          </p>
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
